import {
  AppRunnerClient,
  DescribeServiceCommand,
  ListServicesCommand,
} from "@aws-sdk/client-apprunner";
import * as dotenv from "dotenv";

dotenv.config();

const client = new AppRunnerClient({ region: process.env.AWS_REGION ?? "us-east-1" });

export interface AppRunnerStatus {
  serviceName: string;
  serviceArn: string;
  status: string;
  url: string | null;
  createdAt: Date | undefined;
  updatedAt: Date | undefined;
  cpu: string;
  memory: string;
  imageUri: string | null;
}

/**
 * Gets the status of a specific App Runner service by ARN.
 */
export async function getAppRunnerServiceStatus(
  serviceArn: string
): Promise<AppRunnerStatus | null> {
  try {
    const command = new DescribeServiceCommand({ ServiceArn: serviceArn });
    const response = await client.send(command);
    const svc = response.Service;

    if (!svc) return null;

    return {
      serviceName: svc.ServiceName ?? "Unknown",
      serviceArn: svc.ServiceArn ?? serviceArn,
      status: svc.Status ?? "UNKNOWN",
      url: svc.ServiceUrl ? `https://${svc.ServiceUrl}` : null,
      createdAt: svc.CreatedAt,
      updatedAt: svc.UpdatedAt,
      cpu: svc.InstanceConfiguration?.Cpu ?? "unknown",
      memory: svc.InstanceConfiguration?.Memory ?? "unknown",
      imageUri:
        svc.SourceConfiguration?.ImageRepository?.ImageIdentifier ?? null,
    };
  } catch (err: any) {
    console.error(`[AppRunner] Error fetching service: ${err.message}`);
    return null;
  }
}

/**
 * Lists all App Runner services in the account and their statuses.
 */
export async function listAllAppRunnerServices(): Promise<
  { name: string; arn: string; status: string; url: string }[]
> {
  try {
    const command = new ListServicesCommand({});
    const response = await client.send(command);

    return (response.ServiceSummaryList ?? []).map((svc) => ({
      name: svc.ServiceName ?? "Unknown",
      arn: svc.ServiceArn ?? "",
      status: svc.Status ?? "UNKNOWN",
      url: svc.ServiceUrl ? `https://${svc.ServiceUrl}` : "",
    }));
  } catch (err: any) {
    console.error(`[AppRunner] Error listing services: ${err.message}`);
    return [];
  }
}

/**
 * Returns a human-readable health verdict for a given App Runner status.
 */
export function interpretAppRunnerStatus(status: string): {
  healthy: boolean;
  message: string;
} {
  const statusMap: Record<string, { healthy: boolean; message: string }> = {
    RUNNING: { healthy: true, message: "Service is running normally." },
    PAUSED: { healthy: false, message: "Service is paused — no traffic is being served." },
    CREATE_FAILED: { healthy: false, message: "Service creation failed. Manual intervention needed." },
    DELETE_FAILED: { healthy: false, message: "Service deletion failed." },
    UPDATE_FAILED: { healthy: false, message: "Latest deployment failed. Previous version may still be serving." },
    OPERATION_IN_PROGRESS: { healthy: true, message: "Service is being updated — deployment in progress." },
    DELETED: { healthy: false, message: "Service has been deleted." },
  };

  return statusMap[status] ?? { healthy: false, message: `Unknown status: ${status}` };
}
