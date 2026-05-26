# aws-github-pm-agent

> An AI-powered project manager agent that monitors your GitHub Actions workflows and AWS infrastructure, then uses Claude to synthesize everything into a **prioritized action report**.

Built by [Jayson Quindao](https://linkedin.com/in/jaysonquindao) — github.com/djjrip

---

## What It Does

Every time you run this agent, it:

1. **Polls GitHub Actions** — fetches recent workflow runs across all your repos, calculates failure rates, and identifies the last run status per repo.
2. **Checks AWS App Runner** — pulls real-time service health, URL, and configuration.
3. **Reads CloudWatch Alarms** — identifies any actively firing alarms and summarizes overall alarm health.
4. **Fetches Cost Explorer data** — pulls a daily spend breakdown, top services by cost, and projects your monthly bill.
5. **Runs a Claude AI brain** — feeds all of the above into Claude with a senior DevOps PM system prompt, which produces a prioritized list of action items and a plain-English verdict on your project health.
6. **Outputs a report** — prints a styled terminal report and/or saves a markdown report file.

---

## Setup

### 1. Clone and install

```bash
git clone https://github.com/djjrip/aws-github-pm-agent
cd aws-github-pm-agent
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Fill in your `.env`:

| Variable | Description |
|---|---|
| `ANTHROPIC_API_KEY` | Your Anthropic/Claude API key |
| `GITHUB_TOKEN` | GitHub PAT with `repo` + `workflow` read access |
| `GITHUB_OWNER` | Your GitHub username |
| `GITHUB_REPOS` | Comma-separated list of repo names to monitor |
| `AWS_ACCESS_KEY_ID` | AWS access key (read-only IAM recommended) |
| `AWS_SECRET_ACCESS_KEY` | AWS secret key |
| `AWS_REGION` | Your primary AWS region (e.g. `us-east-1`) |
| `APPRUNNER_SERVICE_ARN` | ARN of your App Runner service |
| `LOOKBACK_DAYS` | How many days of workflow history to analyze (default: `7`) |
| `REPORT_FORMAT` | `terminal`, `markdown`, or `both` (default: `both`) |

### 3. Run it

```bash
npm run agent
```

---

## Running on a Schedule (GitHub Actions)

This repo includes a pre-built workflow at `.github/workflows/agent-cron.yml` that runs the agent **daily at 8am UTC** and uploads the markdown report as a GitHub Actions artifact.

To use it, add these to your repo's **Secrets and Variables**:

**Secrets:**
- `ANTHROPIC_API_KEY`
- `PM_AGENT_GITHUB_TOKEN`
- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`

**Variables:**
- `GITHUB_OWNER`
- `GITHUB_REPOS`
- `AWS_REGION`
- `APPRUNNER_SERVICE_ARN`

You can also trigger it manually from the **Actions** tab in GitHub.

---

## AWS IAM Permissions Required

Create a read-only IAM policy with these permissions for the agent:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Effect": "Allow", "Action": ["apprunner:DescribeService", "apprunner:ListServices"], "Resource": "*" },
    { "Effect": "Allow", "Action": ["cloudwatch:DescribeAlarms", "cloudwatch:GetMetricStatistics"], "Resource": "*" },
    { "Effect": "Allow", "Action": ["ce:GetCostAndUsage"], "Resource": "*" }
  ]
}
```

---

## Project Structure

```
aws-github-pm-agent/
├── src/
│   ├── index.ts               # Entry point
│   ├── agents/
│   │   └── pm-agent.ts        # Claude agent brain
│   ├── tools/
│   │   ├── github.ts          # GitHub Actions API
│   │   ├── aws-apprunner.ts   # App Runner health
│   │   ├── aws-cloudwatch.ts  # CloudWatch alarms
│   │   └── aws-cost.ts        # Cost Explorer
│   └── utils/
│       └── report.ts          # Terminal + markdown reporting
├── .github/
│   └── workflows/
│       └── agent-cron.yml     # Daily scheduled run
├── .env.example
├── package.json
└── tsconfig.json
```

---

## Tech Stack

- **Language:** TypeScript / Node.js
- **AI:** Anthropic Claude (claude-opus-4-5)
- **GitHub:** `@octokit/rest`
- **AWS:** `@aws-sdk/client-apprunner`, `@aws-sdk/client-cloudwatch`, `@aws-sdk/client-cost-explorer`
- **CI/CD:** GitHub Actions

---

## License

MIT — built and maintained by [Jayson Quindao](https://github.com/djjrip)
