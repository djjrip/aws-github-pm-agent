import chalk from "chalk";
import type { CostSummary } from "../tools/aws-cost";
import type { AppRunnerStatus } from "../tools/aws-apprunner";
import type { CloudWatchAlarm } from "../tools/aws-cloudwatch";

export interface AgentReport {
  generatedAt: string;
  infraHealth: {
    appRunner: AppRunnerStatus | null;
    activeAlarms: CloudWatchAlarm[];
    alarmSummary: { total: number; firing: number; ok: number };
  };
  githubHealth: {
    workflowSummary: Record<string, object>;
    repoStats: object[];
  };
  costSummary: CostSummary | null;
  priorityActions: string[];
  agentVerdict: string;
}

/**
 * Prints a styled terminal report from the agent's final output.
 */
export function printTerminalReport(report: AgentReport): void {
  const line = chalk.gray("─".repeat(70));
  const now = new Date(report.generatedAt).toLocaleString();

  console.log("\n" + chalk.bold.blue("┌─────────────────────────────────────────────────────────────────────┐"));
  console.log(chalk.bold.blue("│") + chalk.bold.white("   ⚡ AWS + GITHUB PROJECT MANAGER AGENT REPORT                      ") + chalk.bold.blue("│"));
  console.log(chalk.bold.blue("└─────────────────────────────────────────────────────────────────────┘"));
  console.log(chalk.gray(`  Generated: ${now}\n`));

  // ─── INFRA HEALTH ───────────────────────────────────────
  console.log(chalk.bold.yellow("  🏗  INFRASTRUCTURE HEALTH"));
  console.log(line);

  const ar = report.infraHealth.appRunner;
  if (ar) {
    const statusColor = ar.status === "RUNNING" ? chalk.green : chalk.red;
    console.log(`  App Runner:  ${statusColor(ar.status)}  →  ${chalk.cyan(ar.url ?? "no url")}`);
    console.log(`  Service:     ${ar.serviceName}  (CPU: ${ar.cpu}, Memory: ${ar.memory})`);
  } else {
    console.log("  App Runner:  " + chalk.red("Could not fetch status"));
  }

  const { firing, ok, total } = report.infraHealth.alarmSummary;
  const alarmColor = firing > 0 ? chalk.red : chalk.green;
  console.log(`  CloudWatch:  ${alarmColor(`${firing} FIRING`)} / ${chalk.green(`${ok} OK`)} / ${total} total\n`);

  if (report.infraHealth.activeAlarms.length > 0) {
    console.log(chalk.red("  🚨 Active Alarms:"));
    for (const alarm of report.infraHealth.activeAlarms) {
      console.log(`     • ${chalk.red(alarm.name)}: ${alarm.reason.slice(0, 80)}...`);
    }
    console.log();
  }

  // ─── GITHUB HEALTH ──────────────────────────────────────
  console.log(chalk.bold.yellow("  🐙 GITHUB WORKFLOW HEALTH"));
  console.log(line);

  for (const [repo, summary] of Object.entries(report.githubHealth.workflowSummary)) {
    const s = summary as any;
    const lastColor = s.lastRunConclusion === "success" ? chalk.green : s.lastRunConclusion === "failure" ? chalk.red : chalk.yellow;
    console.log(`  ${chalk.white(repo.padEnd(40))} Last: ${lastColor(s.lastRunConclusion?.padEnd(10) ?? "?")}  Failures: ${chalk.red(s.failed)}/${s.total}  Rate: ${s.failureRate}`);
  }
  console.log();

  // ─── COST SUMMARY ───────────────────────────────────────
  console.log(chalk.bold.yellow("  💰 AWS COST SUMMARY"));
  console.log(line);

  if (report.costSummary) {
    const c = report.costSummary;
    console.log(`  Period:          ${c.periodStart} → ${c.periodEnd}`);
    console.log(`  Total Spend:     ${chalk.green("$" + c.totalUSD.toFixed(2))}`);
    console.log(`  Daily Average:   ${chalk.cyan("$" + c.averageDailyUSD.toFixed(4))}`);
    console.log(`  Projected Month: ${chalk.yellow("$" + c.projectedMonthlyUSD.toFixed(2))}\n`);
    console.log("  Top Services:");
    for (const svc of c.topServices.slice(0, 5)) {
      const bar = "█".repeat(Math.max(1, Math.round(svc.totalUSD * 10)));
      console.log(`    ${chalk.cyan(svc.service.padEnd(40))} ${chalk.green("$" + svc.totalUSD.toFixed(4))}  ${chalk.gray(bar)}`);
    }
    console.log();
  } else {
    console.log("  " + chalk.red("Cost data unavailable.\n"));
  }

  // ─── PRIORITY ACTIONS ───────────────────────────────────
  console.log(chalk.bold.yellow("  🎯 PRIORITY ACTION ITEMS"));
  console.log(line);

  report.priorityActions.forEach((action, i) => {
    const num = chalk.bold.white(`  ${i + 1}.`);
    console.log(`${num} ${action}`);
  });

  console.log();

  // ─── AGENT VERDICT ──────────────────────────────────────
  console.log(chalk.bold.yellow("  🤖 AGENT VERDICT"));
  console.log(line);
  console.log(chalk.white("  " + report.agentVerdict.replace(/\n/g, "\n  ")));
  console.log("\n" + chalk.bold.blue("─".repeat(70)) + "\n");
}

/**
 * Generates a markdown report string from the agent output.
 */
export function generateMarkdownReport(report: AgentReport): string {
  const lines: string[] = [];
  const now = new Date(report.generatedAt).toLocaleString();

  lines.push(`# ⚡ AWS + GitHub Project Manager Agent Report`);
  lines.push(`**Generated:** ${now}\n`);

  lines.push(`## 🏗 Infrastructure Health`);
  const ar = report.infraHealth.appRunner;
  if (ar) {
    lines.push(`- **App Runner Status:** \`${ar.status}\``);
    lines.push(`- **Service URL:** ${ar.url ?? "N/A"}`);
    lines.push(`- **CPU/Memory:** ${ar.cpu} / ${ar.memory}`);
  }
  const { firing, ok, total } = report.infraHealth.alarmSummary;
  lines.push(`- **CloudWatch Alarms:** ${firing} FIRING / ${ok} OK / ${total} total\n`);

  if (report.infraHealth.activeAlarms.length > 0) {
    lines.push(`### 🚨 Active Alarms`);
    for (const a of report.infraHealth.activeAlarms) {
      lines.push(`- **${a.name}:** ${a.reason}`);
    }
    lines.push("");
  }

  lines.push(`## 🐙 GitHub Workflow Health`);
  for (const [repo, s] of Object.entries(report.githubHealth.workflowSummary)) {
    const sum = s as any;
    lines.push(`### ${repo}`);
    lines.push(`- Last Run: \`${sum.lastRunConclusion ?? "unknown"}\` at ${sum.lastRunAt}`);
    lines.push(`- Failed Runs: ${sum.failed}/${sum.total} (${sum.failureRate})`);
    if (sum.lastRunUrl) lines.push(`- [View Run](${sum.lastRunUrl})`);
    lines.push("");
  }

  if (report.costSummary) {
    const c = report.costSummary;
    lines.push(`## 💰 AWS Cost Summary`);
    lines.push(`- **Period:** ${c.periodStart} → ${c.periodEnd}`);
    lines.push(`- **Total Spend:** $${c.totalUSD.toFixed(2)}`);
    lines.push(`- **Daily Average:** $${c.averageDailyUSD.toFixed(4)}`);
    lines.push(`- **Projected Monthly:** $${c.projectedMonthlyUSD.toFixed(2)}\n`);
    lines.push(`| Service | Cost |`);
    lines.push(`|---|---|`);
    for (const svc of c.topServices) {
      lines.push(`| ${svc.service} | $${svc.totalUSD.toFixed(4)} |`);
    }
    lines.push("");
  }

  lines.push(`## 🎯 Priority Action Items`);
  report.priorityActions.forEach((a, i) => lines.push(`${i + 1}. ${a}`));
  lines.push("");

  lines.push(`## 🤖 Agent Verdict`);
  lines.push(report.agentVerdict);

  return lines.join("\n");
}
