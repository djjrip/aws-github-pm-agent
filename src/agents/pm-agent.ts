import Anthropic from "@anthropic-ai/sdk";
import type { AgentReport } from "../utils/report";
import type { WorkflowRun, RepoStats } from "../tools/github";
import type { AppRunnerStatus } from "../tools/aws-apprunner";
import type { CloudWatchAlarm } from "../tools/aws-cloudwatch";
import type { CostSummary } from "../tools/aws-cost";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export interface AgentInput {
  workflowRuns: WorkflowRun[];
  workflowSummary: Record<string, object>;
  repoStats: RepoStats[];
  appRunnerStatus: AppRunnerStatus | null;
  activeAlarms: CloudWatchAlarm[];
  allAlarms: CloudWatchAlarm[];
  costSummary: CostSummary | null;
}

const SYSTEM_PROMPT = `You are a senior DevOps engineering lead and project manager. 
You receive real-time data from GitHub Actions and AWS infrastructure.
Your job is to analyze all inputs and produce:
1. A numbered list of PRIORITY ACTIONS the developer should take today, ordered by urgency.
2. A short VERDICT (2-3 sentences) summarizing the overall health of the project.

Be direct, specific, and technical. No fluff. If something is broken, say exactly what and why.
Format priority actions as plain sentences, one per line, prefixed with urgency: [CRITICAL], [HIGH], [MEDIUM], or [LOW].`;

/**
 * Runs the AI agent with Claude to analyze all infrastructure data
 * and produce a prioritized action report.
 */
export async function runPMAgent(input: AgentInput): Promise<{
  priorityActions: string[];
  agentVerdict: string;
}> {
  const contextBlock = JSON.stringify(
    {
      githubWorkflowSummary: input.workflowSummary,
      repoStats: input.repoStats,
      awsAppRunner: input.appRunnerStatus,
      cloudwatchActiveAlarms: input.activeAlarms,
      cloudwatchAlarmCount: {
        total: input.allAlarms.length,
        firing: input.activeAlarms.length,
        ok: input.allAlarms.filter((a) => a.state === "OK").length,
      },
      awsCostSummary: input.costSummary
        ? {
            totalUSD: input.costSummary.totalUSD,
            averageDailyUSD: input.costSummary.averageDailyUSD,
            projectedMonthlyUSD: input.costSummary.projectedMonthlyUSD,
            topServices: input.costSummary.topServices,
          }
        : null,
    },
    null,
    2
  );

  const userMessage = `Here is the current state of my GitHub + AWS project infrastructure. 
Analyze this data and give me my priority action items and your verdict.

\`\`\`json
${contextBlock}
\`\`\``;

  try {
    const message = await anthropic.messages.create({
      model: "claude-opus-4-5",
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: userMessage }],
    });

    const responseText =
      message.content[0].type === "text" ? message.content[0].text : "";

    // Parse the response into priority actions and verdict
    const lines = responseText.split("\n").filter((l) => l.trim().length > 0);
    const priorityActions: string[] = [];
    const verdictLines: string[] = [];

    let inVerdict = false;
    for (const line of lines) {
      const trimmed = line.trim();

      // Detect verdict section
      if (
        trimmed.toLowerCase().startsWith("verdict") ||
        trimmed.toLowerCase().startsWith("**verdict") ||
        trimmed.toLowerCase().startsWith("## verdict") ||
        trimmed.toLowerCase().startsWith("overall verdict")
      ) {
        inVerdict = true;
        continue;
      }

      // Detect priority action items
      if (
        trimmed.startsWith("[CRITICAL]") ||
        trimmed.startsWith("[HIGH]") ||
        trimmed.startsWith("[MEDIUM]") ||
        trimmed.startsWith("[LOW]") ||
        /^\d+\./.test(trimmed)
      ) {
        if (!inVerdict) {
          priorityActions.push(trimmed);
          continue;
        }
      }

      if (inVerdict && trimmed.length > 0) {
        verdictLines.push(trimmed);
      }
    }

    // Fallback: if parsing fails, use the whole response as the verdict
    if (priorityActions.length === 0 && verdictLines.length === 0) {
      return {
        priorityActions: ["Review the raw agent output below for action items."],
        agentVerdict: responseText,
      };
    }

    return {
      priorityActions:
        priorityActions.length > 0
          ? priorityActions
          : ["No specific action items identified — system appears healthy."],
      agentVerdict:
        verdictLines.length > 0
          ? verdictLines.join(" ")
          : "Agent analysis complete. Review priority actions above.",
    };
  } catch (err: any) {
    console.error(`[Agent] Claude API error: ${err.message}`);
    return {
      priorityActions: ["[ERROR] Could not reach Claude API. Check ANTHROPIC_API_KEY."],
      agentVerdict: "Agent failed to run due to API error.",
    };
  }
}

/**
 * Assembles the full AgentReport object from all raw tool data + agent output.
 */
export function assembleReport(
  input: AgentInput,
  agentOutput: { priorityActions: string[]; agentVerdict: string }
): AgentReport {
  return {
    generatedAt: new Date().toISOString(),
    infraHealth: {
      appRunner: input.appRunnerStatus,
      activeAlarms: input.activeAlarms,
      alarmSummary: {
        total: input.allAlarms.length,
        firing: input.activeAlarms.length,
        ok: input.allAlarms.filter((a) => a.state === "OK").length,
      },
    },
    githubHealth: {
      workflowSummary: input.workflowSummary,
      repoStats: input.repoStats,
    },
    costSummary: input.costSummary,
    priorityActions: agentOutput.priorityActions,
    agentVerdict: agentOutput.agentVerdict,
  };
}
