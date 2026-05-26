import { Octokit } from "@octokit/rest";
import * as dotenv from "dotenv";

dotenv.config();

const octokit = new Octokit({ auth: process.env.GITHUB_TOKEN });
const owner = process.env.GITHUB_OWNER!;

export interface WorkflowRun {
  repo: string;
  workflow: string;
  status: string;
  conclusion: string | null;
  createdAt: string;
  url: string;
  durationSeconds: number | null;
}

export interface RepoStats {
  repo: string;
  openIssues: number;
  openPRs: number;
  lastPushAt: string | null;
  defaultBranch: string;
  stars: number;
}

/**
 * Fetches recent workflow runs across all configured repos.
 */
export async function getWorkflowRuns(
  repos: string[],
  lookbackDays: number = 7
): Promise<WorkflowRun[]> {
  const since = new Date();
  since.setDate(since.getDate() - lookbackDays);
  const sinceISO = since.toISOString();

  const allRuns: WorkflowRun[] = [];

  for (const repo of repos) {
    try {
      const { data } = await octokit.actions.listWorkflowRunsForRepo({
        owner,
        repo,
        created: `>=${sinceISO}`,
        per_page: 25,
      });

      for (const run of data.workflow_runs) {
        let durationSeconds: number | null = null;
        if (run.run_started_at && run.updated_at) {
          const start = new Date(run.run_started_at).getTime();
          const end = new Date(run.updated_at).getTime();
          durationSeconds = Math.round((end - start) / 1000);
        }

        allRuns.push({
          repo,
          workflow: run.name ?? "Unknown",
          status: run.status ?? "unknown",
          conclusion: run.conclusion,
          createdAt: run.created_at,
          url: run.html_url,
          durationSeconds,
        });
      }
    } catch (err: any) {
      console.error(`[GitHub] Error fetching runs for ${repo}: ${err.message}`);
    }
  }

  return allRuns;
}

/**
 * Fetches repo-level stats (issues, PRs, last push, stars) for each repo.
 */
export async function getRepoStats(repos: string[]): Promise<RepoStats[]> {
  const stats: RepoStats[] = [];

  for (const repo of repos) {
    try {
      const [repoData, prs] = await Promise.all([
        octokit.repos.get({ owner, repo }),
        octokit.pulls.list({ owner, repo, state: "open", per_page: 1 }),
      ]);

      stats.push({
        repo,
        openIssues: repoData.data.open_issues_count,
        openPRs: prs.data.length,
        lastPushAt: repoData.data.pushed_at,
        defaultBranch: repoData.data.default_branch,
        stars: repoData.data.stargazers_count,
      });
    } catch (err: any) {
      console.error(`[GitHub] Error fetching stats for ${repo}: ${err.message}`);
    }
  }

  return stats;
}

/**
 * Summarizes workflow health across repos — failure rates, last run status per repo.
 */
export function summarizeWorkflowHealth(runs: WorkflowRun[]): Record<string, object> {
  const byRepo: Record<string, WorkflowRun[]> = {};

  for (const run of runs) {
    if (!byRepo[run.repo]) byRepo[run.repo] = [];
    byRepo[run.repo].push(run);
  }

  const summary: Record<string, object> = {};

  for (const [repo, repoRuns] of Object.entries(byRepo)) {
    const total = repoRuns.length;
    const failed = repoRuns.filter((r) => r.conclusion === "failure").length;
    const succeeded = repoRuns.filter((r) => r.conclusion === "success").length;
    const inProgress = repoRuns.filter((r) => r.status === "in_progress").length;
    const lastRun = repoRuns.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )[0];

    summary[repo] = {
      total,
      failed,
      succeeded,
      inProgress,
      failureRate: total > 0 ? `${Math.round((failed / total) * 100)}%` : "0%",
      lastRunConclusion: lastRun?.conclusion ?? lastRun?.status ?? "unknown",
      lastRunAt: lastRun?.createdAt ?? "N/A",
      lastRunUrl: lastRun?.url ?? "N/A",
    };
  }

  return summary;
}
