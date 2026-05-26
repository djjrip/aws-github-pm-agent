import {
  CloudWatchClient,
  DescribeAlarmsCommand,
  GetMetricStatisticsCommand,
  StateValue,
} from "@aws-sdk/client-cloudwatch";
import * as dotenv from "dotenv";

dotenv.config();

const client = new CloudWatchClient({ region: process.env.AWS_REGION ?? "us-east-1" });

export interface CloudWatchAlarm {
  name: string;
  description: string | undefined;
  state: string;
  reason: string;
  updatedAt: Date | undefined;
  namespace: string | undefined;
  metricName: string | undefined;
  threshold: number | undefined;
}

export interface MetricDataPoint {
  timestamp: Date | undefined;
  value: number;
  unit: string | undefined;
}

/**
 * Fetches all CloudWatch alarms and their current state.
 */
export async function getCloudWatchAlarms(): Promise<CloudWatchAlarm[]> {
  try {
    const command = new DescribeAlarmsCommand({ MaxRecords: 50 });
    const response = await client.send(command);

    return (response.MetricAlarms ?? []).map((alarm) => ({
      name: alarm.AlarmName ?? "Unknown",
      description: alarm.AlarmDescription,
      state: alarm.StateValue ?? "UNKNOWN",
      reason: alarm.StateReason ?? "",
      updatedAt: alarm.StateUpdatedTimestamp,
      namespace: alarm.Namespace,
      metricName: alarm.MetricName,
      threshold: alarm.Threshold,
    }));
  } catch (err: any) {
    console.error(`[CloudWatch] Error fetching alarms: ${err.message}`);
    return [];
  }
}

/**
 * Returns only ALARM state (firing) alarms.
 */
export async function getActiveAlarms(): Promise<CloudWatchAlarm[]> {
  try {
    const command = new DescribeAlarmsCommand({
      StateValue: StateValue.ALARM,
      MaxRecords: 50,
    });
    const response = await client.send(command);

    return (response.MetricAlarms ?? []).map((alarm) => ({
      name: alarm.AlarmName ?? "Unknown",
      description: alarm.AlarmDescription,
      state: alarm.StateValue ?? "ALARM",
      reason: alarm.StateReason ?? "",
      updatedAt: alarm.StateUpdatedTimestamp,
      namespace: alarm.Namespace,
      metricName: alarm.MetricName,
      threshold: alarm.Threshold,
    }));
  } catch (err: any) {
    console.error(`[CloudWatch] Error fetching active alarms: ${err.message}`);
    return [];
  }
}

/**
 * Summarizes alarm health across all alarms.
 */
export function summarizeAlarmHealth(alarms: CloudWatchAlarm[]): {
  total: number;
  firing: number;
  ok: number;
  insufficientData: number;
  criticalAlarms: string[];
} {
  const firing = alarms.filter((a) => a.state === "ALARM");
  const ok = alarms.filter((a) => a.state === "OK");
  const insufficientData = alarms.filter((a) => a.state === "INSUFFICIENT_DATA");

  return {
    total: alarms.length,
    firing: firing.length,
    ok: ok.length,
    insufficientData: insufficientData.length,
    criticalAlarms: firing.map((a) => `${a.name}: ${a.reason}`),
  };
}
