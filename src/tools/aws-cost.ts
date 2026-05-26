import {
  CostExplorerClient,
  GetCostAndUsageCommand,
  Granularity,
} from "@aws-sdk/client-cost-explorer";
import * as dotenv from "dotenv";

dotenv.config();

// Cost Explorer is global — must use us-east-1
const client = new CostExplorerClient({ region: "us-east-1" });

export interface DailyCost {
  date: string;
  totalUSD: number;
  serviceBreakdown: Record<string, number>;
}

export interface CostSummary {
  periodStart: string;
  periodEnd: string;
  totalUSD: number;
  dailyCosts: DailyCost[];
  topServices: { service: string; totalUSD: number }[];
  averageDailyUSD: number;
  projectedMonthlyUSD: number;
}

/**
 * Fetches AWS cost data for the past N days, broken down by service.
 */
export async function getCostSummary(lookbackDays: number = 7): Promise<CostSummary | null> {
  const end = new Date();
  const start = new Date();
  start.setDate(start.getDate() - lookbackDays);

  const startStr = start.toISOString().split("T")[0];
  const endStr = end.toISOString().split("T")[0];

  try {
    const command = new GetCostAndUsageCommand({
      TimePeriod: { Start: startStr, End: endStr },
      Granularity: Granularity.DAILY,
      GroupBy: [{ Type: "DIMENSION", Key: "SERVICE" }],
      Metrics: ["UnblendedCost"],
    });

    const response = await client.send(command);
    const results = response.ResultsByTime ?? [];

    let grandTotal = 0;
    const dailyCosts: DailyCost[] = [];
    const serviceMap: Record<string, number> = {};

    for (const day of results) {
      const date = day.TimePeriod?.Start ?? "unknown";
      let dayTotal = 0;
      const dayServices: Record<string, number> = {};

      for (const group of day.Groups ?? []) {
        const serviceName = group.Keys?.[0] ?? "Unknown";
        const amount = parseFloat(group.Metrics?.UnblendedCost?.Amount ?? "0");

        dayTotal += amount;
        dayServices[serviceName] = amount;

        if (!serviceMap[serviceName]) serviceMap[serviceName] = 0;
        serviceMap[serviceName] += amount;
      }

      grandTotal += dayTotal;
      dailyCosts.push({ date, totalUSD: parseFloat(dayTotal.toFixed(4)), serviceBreakdown: dayServices });
    }

    const topServices = Object.entries(serviceMap)
      .map(([service, totalUSD]) => ({ service, totalUSD: parseFloat(totalUSD.toFixed(4)) }))
      .sort((a, b) => b.totalUSD - a.totalUSD)
      .slice(0, 8);

    const avgDaily = grandTotal / lookbackDays;
    const daysInMonth = new Date(end.getFullYear(), end.getMonth() + 1, 0).getDate();
    const projectedMonthly = avgDaily * daysInMonth;

    return {
      periodStart: startStr,
      periodEnd: endStr,
      totalUSD: parseFloat(grandTotal.toFixed(4)),
      dailyCosts,
      topServices,
      averageDailyUSD: parseFloat(avgDaily.toFixed(4)),
      projectedMonthlyUSD: parseFloat(projectedMonthly.toFixed(2)),
    };
  } catch (err: any) {
    console.error(`[CostExplorer] Error fetching costs: ${err.message}`);
    return null;
  }
}
