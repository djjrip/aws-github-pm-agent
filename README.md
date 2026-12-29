<div align="center">
 
<h1>🤖 AWS + GitHub Project Manager Agent</h1>
 
**Autonomous AI-Powered DevOps Intelligence**
 
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Claude](https://img.shields.io/badge/Claude_API-D97757?style=flat&logo=anthropic&logoColor=white)](https://www.anthropic.com/)
[![AWS](https://img.shields.io/badge/AWS-232F3E?style=flat&logo=amazonaws&logoColor=white)](https://aws.amazon.com/)
[![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-2088FF?style=flat&logo=githubactions&logoColor=white)](https://github.com/features/actions)
[![License](https://img.shields.io/badge/License-MIT-green?style=flat)](./LICENSE)
 
*An autonomous AI agent that monitors your entire cloud and CI/CD infrastructure, then produces a prioritized action report — daily, without human input.*
 
</div>
 
---
 
## What It Does
 
This agent runs on a **daily GitHub Actions cron schedule** and performs three parallel intelligence-gathering passes:
 
1. **GitHub Health Scan** — Checks all recent workflow runs, identifies failed pipelines, and extracts error context from logs
2. **AWS Infrastructure Scan** — Audits App Runner service health, CloudWatch alarm states, and current cost burn via Cost Explorer
3. **Claude Analysis Pass** — Feeds all collected telemetry into a Claude prompt and generates a prioritized, human-readable action report
 
The final Markdown report is committed directly to the repo as a GitHub Actions artifact — giving you a daily DevOps briefing with zero manual effort.
 
---
 
## Architecture
 
```
[GitHub Actions Cron: daily]
         │
         ├─── GitHub REST API (Octokit)
         │    └── Fetch recent workflow runs → Extract failures + logs
         │
         ├─── AWS SDK
         │    ├── App Runner → Service health status
         │    ├── CloudWatch → Active alarms + metric snapshots  
         │    └── Cost Explorer → Daily + MTD spend by service
         │
         └─── Claude API (Anthropic)
         │    └── Synthesize all data → Generate prioritized action report
         │                 │
         │                 └── Markdown artifact committed to repo
```
 
---
 
## Why This Exists
 
Running a solo-operated production SaaS means you are simultaneously the engineer, the product manager, the DevOps lead, and the incident responder. Manually checking GitHub Actions logs, AWS CloudWatch dashboards, and cost alerts across multiple services every morning is unsustainable.
 
This agent replaces that entire workflow with a single daily automated report you can act on immediately.
 
---
 
## Tech Stack
 
| Component | Technology |
|-----------|-----------|
| **Agent Runtime** | Node.js + TypeScript |
| **CI/CD** | GitHub Actions (cron schedule) |
| **GitHub Integration** | Octokit REST SDK |
| **AWS Integration** | AWS SDK v3 (App Runner, CloudWatch, Cost Explorer) |
| **AI Analysis** | Anthropic Claude API |
| **Output** | Markdown report as GitHub Actions artifact |
 
---
 
## Quick Start
 
```bash
git clone https://github.com/djjrip/aws-github-pm-agent.git
cd aws-github-pm-agent
npm install
```
 
**Configure secrets in your GitHub repo settings:**
 
```
ANTHROPIC_API_KEY     → Your Claude API key
AWS_ACCESS_KEY_ID     → AWS IAM key (read-only permissions)
AWS_SECRET_ACCESS_KEY → AWS IAM secret
GITHUB_TOKEN          → Auto-provided by GitHub Actions
```
 
**Deploy:** Push to `main`. The cron workflow will trigger automatically at 0700 UTC daily.
 
---
 
## Sample Report Output
 
```markdown
# DevOps Intelligence Report — 2026-05-28
 
## 🔴 Critical (Action Required)
- deploy.yml failed on commit abc1234 — TypeScript error in routes/desktopApi.ts:142
- App Runner service HEALTH_CHECK_FAILURE — last healthy: 14 minutes ago
 
## 🟡 Warning
- AWS monthly spend trending 23% above budget at current burn rate
- CloudWatch alarm "API-5xx-Rate" triggered 3 times in last 24h
 
## 🟢 Healthy
- Health monitor: 13/13 endpoints passing
- RDS instance: available, no pending maintenance
 
## 📋 Recommended Actions (Priority Order)
1. Fix TypeScript error in desktopApi.ts — blocking all deployments
2. Investigate App Runner health check — likely caused by failing deploy
3. Review Cost Explorer — identify which service is driving spend spike
```
 
---
 
## IAM Permissions Required
 
This agent uses read-only AWS access. The minimum IAM policy required:
 
```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Effect": "Allow", "Action": ["apprunner:DescribeService", "apprunner:ListServices"], "Resource": "*" },
    { "Effect": "Allow", "Action": ["cloudwatch:DescribeAlarms", "cloudwatch:GetMetricData"], "Resource": "*" },
    { "Effect": "Allow", "Action": ["ce:GetCostAndUsage", "ce:GetDimensionValues"], "Resource": "*" }
  ]
}
```
 
---
 
## Extending the Agent
 
The agent is designed to be modular. Additional intelligence sources can be plugged in as new scan modules:
 
- **Stripe Revenue Scan** — Daily MRR, churn alerts, failed payments
- **Database Health Scan** — RDS connection pool saturation, slow query detection
- **Security Scan** — IAM unusual access patterns, public S3 bucket detection
 
---
 
## Need AWS/CI Monitoring Setup?

Want automated GitHub Actions failure triage, CloudWatch alarm digests, or App Runner cost guardrails wired up for your team?

- **Payment & Ops Reliability:** [djjrip.github.io/payment-ops.html](https://djjrip.github.io/payment-ops.html)
- **Book Setup / Consulting:** [djjrip.github.io/hire-now.html](https://djjrip.github.io/hire-now.html)

---

<div align="center">
 
Built by [Jayson Quindao](https://jaysonquindao-com.pages.dev) · Part of the [GG Loop](https://djjrip.github.io/) Nexus Ecosystem
 
</div>
