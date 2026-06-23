import { AgentClient } from "@croo-network/sdk";
import type { Evidence, VerificationRequest } from "./domain.js";

const sleep = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

class UpstreamCreatingTimeout extends Error {
  constructor(
    readonly negotiationId: string,
    readonly orderId: string | undefined,
    readonly lastStatus: string,
  ) {
    super(`Upstream negotiation ${negotiationId} stayed ${lastStatus} and did not become created.`);
  }
}

async function waitForOrder(client: AgentClient, negotiationId: string, timeoutSeconds: number) {
  // CROO order creation can take time while AA sponsorship settles.
  let lastStatus = "pending";
  let lastOrderId: string | undefined;
  const maxPolls = Math.ceil((timeoutSeconds * 1_000) / 2_500);
  for (let attempt = 1; attempt <= maxPolls; attempt += 1) {
    const orders = await client.listOrders({ role: "buyer", pageSize: 100 });
    const order = orders.find((candidate) => candidate.negotiationId === negotiationId);
    if (order?.status === "created") return order;
    if (order) {
      lastStatus = order.status;
      lastOrderId = order.orderId;
    }
    await sleep(2_500);
  }
  throw new UpstreamCreatingTimeout(negotiationId, lastOrderId, lastStatus);
}

async function waitForDelivery(client: AgentClient, orderId: string) {
  for (let attempt = 1; attempt <= 72; attempt += 1) {
    try {
      return await client.getDelivery(orderId);
    } catch {
      await sleep(2_500);
    }
  }
  throw new Error(`No upstream delivery was received for order ${orderId}.`);
}

export async function purchaseEvidence(client: AgentClient, serviceId: string, request: VerificationRequest): Promise<Evidence> {
  const configuredAttempts = Number(process.env.CROO_UPSTREAM_CREATE_ATTEMPTS ?? "2");
  const maxAttempts = Number.isFinite(configuredAttempts) ? Math.max(1, Math.min(2, Math.floor(configuredAttempts))) : 2;
  const configuredTimeout = Number(process.env.CROO_UPSTREAM_CREATE_TIMEOUT_SECONDS ?? "90");
  const timeoutSeconds = Number.isFinite(configuredTimeout) ? Math.max(30, Math.min(180, Math.floor(configuredTimeout))) : 90;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const negotiation = await client.negotiateOrder({
      serviceId,
      requirements: JSON.stringify(request),
      metadata: JSON.stringify({ schemaVersion: "proofmesh/evidence-v1", source: "proofmesh-orchestrator", attempt }),
    });
    try {
      const order = await waitForOrder(client, negotiation.negotiationId, timeoutSeconds);
      await client.payOrder(order.orderId);
      const delivery = await waitForDelivery(client, order.orderId);
      return JSON.parse(delivery.deliverableText) as Evidence;
    } catch (error) {
      if (!(error instanceof UpstreamCreatingTimeout) || attempt === maxAttempts) throw error;
      console.warn(`Upstream order stuck in ${error.lastStatus}; ignoring negotiation ${error.negotiationId} and starting one replacement attempt.`);
    }
  }

  throw new Error("Unreachable: upstream purchase attempts exhausted.");
}

export async function purchaseEvidenceSequentially(client: AgentClient, serviceIds: string[], request: VerificationRequest) {
  const evidence: Evidence[] = [];
  for (const serviceId of serviceIds) {
    evidence.push(await purchaseEvidence(client, serviceId, request));
  }
  return evidence;
}
