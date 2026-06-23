import "dotenv/config";
import { AgentClient } from "@croo-network/sdk";
import { verificationRequestSchema } from "./domain.js";
import { safeLogger } from "./safe-logger.js";

const required = ["CROO_API_URL", "CROO_WS_URL", "CROO_SDK_KEY"] as const;
for (const name of required) {
  if (!process.env[name]) throw new Error(`Missing ${name}.`);
}

const services = [
  ["source-scout", process.env.CROO_SOURCE_SCOUT_SERVICE_ID],
  ["claim-checker", process.env.CROO_CLAIM_CHECKER_SERVICE_ID],
  ["risk-analyst", process.env.CROO_RISK_LENS_SERVICE_ID],
] as const;

if (services.some(([, serviceId]) => !serviceId)) {
  throw new Error("Configure all three upstream service IDs before preflight.");
}

const client = new AgentClient(
  { baseURL: process.env.CROO_API_URL!, wsURL: process.env.CROO_WS_URL!, rpcURL: process.env.BASE_RPC_URL, logger: safeLogger },
  process.env.CROO_SDK_KEY!,
);

const request = verificationRequestSchema.parse({
  projectName: process.env.DEMO_PROJECT_NAME ?? "ProofMesh upstream preflight",
  projectUrl: process.env.DEMO_PROJECT_URL ?? "https://example.com",
  claim: process.env.DEMO_CLAIM ?? "ProofMesh verifies that a CAP Provider can create an unpaid preflight order.",
  evidenceUrls: process.env.DEMO_EVIDENCE_URLS?.split(/[,\r\n]+/).map((value) => value.trim()).filter(Boolean),
  requestedBy: "ProofMesh upstream preflight",
});

const sleep = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function waitForCreated(role: string, negotiationId: string) {
  let lastStatus = "pending";
  let orderId: string | undefined;
  for (let attempt = 1; attempt <= 36; attempt += 1) {
    const orders = await client.listOrders({ role: "buyer", pageSize: 100 });
    const order = orders.find((candidate) => candidate.negotiationId === negotiationId);
    if (order) {
      orderId = order.orderId;
      lastStatus = order.status;
      if (order.status === "created") return { role, negotiationId, orderId, status: "created" as const };
    }
    await sleep(2_500);
  }
  return { role, negotiationId, orderId, status: lastStatus };
}

console.log("Starting unpaid upstream CAP preflight. This script never calls payOrder.");

const negotiations = await Promise.all(services.map(async ([role, serviceId]) => {
  const negotiation = await client.negotiateOrder({
    serviceId: serviceId!,
    requirements: JSON.stringify(request),
    metadata: JSON.stringify({ schemaVersion: "proofmesh/preflight-v1", source: "proofmesh", noPayment: true, role }),
  });
  console.log(`${role}: negotiation ${negotiation.negotiationId} created; awaiting created status without payment.`);
  return { role, negotiationId: negotiation.negotiationId };
}));

const results = await Promise.all(negotiations.map(({ role, negotiationId }) => waitForCreated(role, negotiationId)));
for (const result of results) {
  console.log(`${result.role}: ${result.status} ${result.orderId ?? "(no order id)"}`);
}

if (results.some((result) => result.status !== "created")) {
  throw new Error("At least one upstream preflight did not reach created. No payment was attempted.");
}

console.log("All three upstream providers reached created. No payment was attempted.");
