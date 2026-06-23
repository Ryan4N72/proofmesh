import "dotenv/config";
import { AgentClient } from "@croo-network/sdk";
import { verificationRequestSchema } from "./domain.js";
import { safeLogger } from "./safe-logger.js";

const required = ["CROO_API_URL", "CROO_WS_URL", "CROO_REQUESTER_SDK_KEY", "CROO_TARGET_SERVICE_ID"] as const;
for (const name of required) {
  if (!process.env[name]) {
    throw new Error(`Missing ${name}. Configure the requester Agent and ProofMesh service ID in .env.`);
  }
}

const requester = new AgentClient(
  {
    baseURL: process.env.CROO_API_URL!,
    wsURL: process.env.CROO_WS_URL!,
    rpcURL: process.env.BASE_RPC_URL,
    logger: safeLogger,
  },
  process.env.CROO_REQUESTER_SDK_KEY!,
);

const request = verificationRequestSchema.parse({
  projectName: process.env.DEMO_PROJECT_NAME ?? "Example Agent Network",
  projectUrl: process.env.DEMO_PROJECT_URL ?? "https://example.com",
  claim:
    process.env.DEMO_CLAIM ??
    "The project provides a paid, callable agent service with verifiable delivery.",
  evidenceUrls: process.env.DEMO_EVIDENCE_URLS
    ?.split(/[,\r\n]+/)
    .map((value) => value.trim())
    .filter(Boolean),
  requestedBy: "ProofMesh CROO requester",
});

const sleep = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function waitForOrder(negotiationId: string) {
  for (let attempt = 1; attempt <= 72; attempt += 1) {
    const orders = await requester.listOrders({ role: "buyer", pageSize: 100 });
    const order = orders.find((candidate) => candidate.negotiationId === negotiationId);
    if (order?.status === "created") return order;
    console.log(`Waiting for ProofMesh to accept negotiation (${attempt}/24)…`);
    await sleep(2_500);
  }
  throw new Error("ProofMesh did not create an order within 3 minutes. Confirm the provider is online.");
}

async function waitForDelivery(orderId: string) {
  // Three sequential counterparties can take several minutes to create and deliver.
  for (let attempt = 1; attempt <= 240; attempt += 1) {
    try {
      return await requester.getDelivery(orderId);
    } catch {
      console.log(`Waiting for Verification Pack delivery (${attempt}/24)…`);
      await sleep(2_500);
    }
  }
  throw new Error("ProofMesh did not deliver within 10 minutes.");
}

const stream = await requester.connectWebSocket();
console.log("ProofMesh Buyer is online. Creating an order…");

try {
  const negotiationId = process.env.CROO_RESUME_NEGOTIATION_ID ?? (
    await requester.negotiateOrder({
      serviceId: process.env.CROO_TARGET_SERVICE_ID!,
      requirements: JSON.stringify(request),
      metadata: JSON.stringify({ schemaVersion: "proofmesh/v1", source: "proofmesh-requester" }),
    })
  ).negotiationId;

  console.log(`Using negotiation: ${negotiationId}`);
  const order = await waitForOrder(negotiationId);
  console.log(`Order created: ${order.orderId}. Paying ${order.price} ${order.paymentToken}…`);

  const payment = await requester.payOrder(order.orderId);
  console.log(`Payment submitted: ${payment.txHash}`);

  const delivery = await waitForDelivery(order.orderId);
  console.log(`Verification Pack delivered for order ${order.orderId}:`);
  console.log(delivery.deliverableText);
} finally {
  stream.close();
}
