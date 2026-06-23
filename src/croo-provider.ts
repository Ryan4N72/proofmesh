import "dotenv/config";
import { AgentClient, DeliverableType, EventType } from "@croo-network/sdk";
import { purchaseEvidenceSequentially } from "./cap-orders.js";
import type { VerificationRequest } from "./domain.js";
import { parseCrooVerificationRequest } from "./request-parser.js";
import { safeLogger } from "./safe-logger.js";
import { createEvidenceFixture, createVerificationPack } from "./verification.js";
import { generateEvidence } from "./ai-evidence.js";

const required = ["CROO_API_URL", "CROO_WS_URL", "CROO_SDK_KEY"] as const;
for (const name of required) {
  if (!process.env[name]) {
    throw new Error(`Missing ${name}. Copy .env.example to .env and configure your CROO provider credentials.`);
  }
}

const client = new AgentClient(
  {
    baseURL: process.env.CROO_API_URL!,
    wsURL: process.env.CROO_WS_URL!,
    rpcURL: process.env.BASE_RPC_URL,
    logger: safeLogger,
  },
  process.env.CROO_SDK_KEY!,
);

console.log(`Connecting ProofMesh to CROO at ${process.env.CROO_WS_URL}…`);
const connectionTimeout = new Promise<never>((_, reject) => {
  setTimeout(() => reject(new Error("CROO WebSocket handshake timed out after 15 seconds.")), 15_000);
});
const stream = await Promise.race([client.connectWebSocket(), connectionTimeout]);

const upstreamServices = [
  process.env.CROO_SOURCE_SCOUT_SERVICE_ID,
  process.env.CROO_CLAIM_CHECKER_SERVICE_ID,
  process.env.CROO_RISK_LENS_SERVICE_ID,
].filter((serviceId): serviceId is string => Boolean(serviceId));
const upstreamPaymentsEnabled = process.env.PROOFMESH_ENABLE_UPSTREAM_PAYMENTS === "true";
// A paid order gets one automatic processing attempt. Retrying after a failed
// upstream negotiation would create duplicate unpaid negotiations, so recovery
// is intentionally explicit via the recovery command.
const attemptedOrders = new Set<string>();

function safeErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "Unknown error (details could not be safely rendered).";
}

async function createPilotEvidence(request: VerificationRequest) {
  const roles = ["source-scout", "claim-checker", "risk-analyst"] as const;
  return Promise.all(roles.map(async (role) => {
    try {
      return await generateEvidence(role, request);
    } catch (error) {
      console.warn(`Pilot Mode: ${role} fell back to a labelled fixture: ${safeErrorMessage(error)}`);
      return createEvidenceFixture(role, request);
    }
  }));
}

async function deliverPaidOrder(orderId: string) {
  if (attemptedOrders.has(orderId)) return;
  attemptedOrders.add(orderId);
  try {
    const order = await client.getOrder(orderId);
    if (order.status !== "paid") return;
    const negotiation = await client.getNegotiation(order.negotiationId);
    const request = parseCrooVerificationRequest(negotiation.requirements, order.requesterAgentId);
    const evidence = upstreamPaymentsEnabled
      ? await purchaseEvidenceSequentially(client, upstreamServices, request)
      : await createPilotEvidence(request);
    const pack = createVerificationPack(request, upstreamPaymentsEnabled ? "cap-provider" : "cap-pilot", evidence);
    await client.deliverOrder(orderId, {
      deliverableType: DeliverableType.Text,
      deliverableText: JSON.stringify(pack),
    });
    console.log(`Delivered Verification Pack for paid order ${orderId}.`);
  } catch (error) {
    // Some third-party error objects have unsafe inspect hooks. Logging the
    // whole object can crash Node and strand an otherwise recoverable order.
    console.error(`Unable to deliver Verification Pack; manual recovery is required before retrying: ${safeErrorMessage(error)}`);
  }
}

stream.on(EventType.NegotiationCreated, async (event) => {
  try {
    const accepted = await client.acceptNegotiation(event.negotiation_id!);
    console.log(`Accepted negotiation; order ${accepted.order.orderId} created.`);
  } catch (error) {
    console.error(`Unable to accept negotiation: ${safeErrorMessage(error)}`);
  }
});

stream.on(EventType.OrderPaid, async (event) => {
  await deliverPaidOrder(event.order_id!);
});

// Reconcile after a WebSocket reconnect so a paid order is never missed.
setInterval(async () => {
  try {
    const orders = await client.listOrders({ role: "provider", pageSize: 100 });
    for (const order of orders) {
      if (order.status === "paid") await deliverPaidOrder(order.orderId);
    }
  } catch (error) {
    console.error(`Unable to reconcile paid ProofMesh orders: ${safeErrorMessage(error)}`);
  }
}, 10_000).unref();

stream.on(EventType.OrderCompleted, (event) => {
  console.log(`Order ${event.order_id} settled.`);
});

process.on("SIGINT", () => {
  stream.close();
  process.exit(0);
});

console.log("ProofMesh CAP provider is online and waiting for CROO orders.");
