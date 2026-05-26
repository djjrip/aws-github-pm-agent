import * as dotenv from "dotenv";
import * as fs from "fs";
import * as path from "path";
import ora from "ora";
import { getWorkflowRuns, getRepoStats, summarizeWorkflowHealth } from "./tools/github";
import { getAppRunnerServiceStatus } from "./tools/aws-apprunner";
import { getCloudWatchAlarms, getActiveAlarms } from "./tools/aws-cloudwatch";
import { getCostSummary } from "./tools/aws-cost";
import { runPMAgent, assembleReport, type AgentInput } from "./agents/pm-agent";
import { printTerminalReport, generateMarkdownReport } from "./utils/report";

dotenv.config();

async function main() {
  console.log("\n\x1b[34m⚡ AWS + GitHub Project Manager Agent\x1b[0m");
  console.log("\x1b[90mStarting data collection...\x1b[0m\n");

  const repos = (process.env.GITHUB_REPOS ?? "")
    .split(",")
    .map((r) => r.trim())
    .filter(Boolean);

  if (repos.length === 0) {
    console.error("❌ No repos configured. Set GITHUB_REPOS in your .env file.");
    process.exit(1);
  }

  const lookbackDays = parseInt(process.env.LOOKBACK_DAYS ?? "7", 10);

  // ─── COLLECT ALL DATA IN PARALLEL ────────────────────────────────────────
  const spinner = ora("Fetching data from GitHub + AWS...").start();

  const [workflowRuns, repoStats, appRunnerStatus, allAlarms, activeAlarms, costSummary] =
    await Promise.allSettled([
      getWorkflowRuns(repos, lookbackDays),
      getRepoStats(repos),
      process.env.APPRUNNER_SERVICE_ARN
        ? getAppRunnerServiceStatus(process.env.APPRUNNER_SERVICE_ARN)
        : Promise.resolve(null),
      getCloudWatchAlarms(),
      getActiveAlarms(),
      getCostSummary(lookbackDays),
    ]);

  spinner.succeed("Data collected.");

  // Safely unpack settled results
  const resolvedWorkflowRuns =
    workflowRuns.status === "fulfilled" ? workflowRuns.value : [];
  const resolvedRepoStats =
    repoStats.status === "fulfilled" ? repoStats.value : [];
  const resolvedAppRunner =
    appRunnerStatus.status === "fulfilled" ? appRunnerStatus.value : null;
  const resolvedAllAlarms =
    allAlarms.status === "fulfilled" ? allAlarms.value : [];
  const resolvedActiveAlarms =
    activeAlarms.status === "fulfilled" ? activeAlarms.value : [];
  const resolvedCostSummary =
    costSummary.status === "fulfilled" ? costSummary.value : null;

  const workflowSummary = summarizeWorkflowHealth(resolvedWorkflowRuns);

  const agentInput: AgentInput = {
    workflowRuns: resolvedWorkflowRuns,
    workflowSummary,
    repoStats: resolvedRepoStats,
    appRunnerStatus: resolvedAppRunner,
    activeAlarms: resolvedActiveAlarms,
    allAlarms: resolvedAllAlarms,
    costSummary: resolvedCostSummary,
  };

  // ─── RUN AGENT BRAIN ─────────────────────────────────────────────────────
  const agentSpinner = ora("Running Claude agent analysis...").start();
  const agentOutput = await runPMAgent(agentInput);
  agentSpinner.succeed("Agent analysis complete.");

  // ─── ASSEMBLE + OUTPUT REPORT ────────────────────────────────────────────
  const report = assembleReport(agentInput, agentOutput);

  const format = process.env.REPORT_FORMAT ?? "both";

  if (format === "terminal" || format === "both") {
    printTerminalReport(report);
  }

  if (format === "markdown" || format === "both") {
    const outputPath = process.env.REPORT_OUTPUT_PATH ?? "./reports";
    if (!fs.existsSync(outputPath)) fs.mkdirSync(outputPath, { recursive: true });

    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const filePath = path.join(outputPath, `report-${timestamp}.md`);
    const markdown = generateMarkdownReport(report);
    fs.writeFileSync(filePath, markdown, "utf-8");

    console.log(`\x1b[32m📄 Markdown report saved to: ${filePath}\x1b[0m\n`);
  }
}

main().catch((err) => {
  console.error("\n❌ Agent crashed:", err.message);
  process.exit(1);
});
