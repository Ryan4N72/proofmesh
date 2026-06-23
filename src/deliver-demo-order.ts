import "dotenv/config";
import { AgentClient, DeliverableType } from "@croo-network/sdk";
import { verificationRequestSchema } from "./domain.js";
import { safeLogger } from "./safe-logger.js";
import { createVerificationPack } from "./verification.js";

const orderId = process.env.PROOFMESH_RESUME_ORDER_ID;
if (!orderId || !process.env.CROO_SDK_KEY || !process.env.CROO_API_URL || !process.env.CROO_WS_URL) {
  throw new Error("Set PROOFMESH_RESUME_ORDER_ID and CROO provider credentials before delivering an order.");
}

const client = new AgentClient(
  { baseURL: process.env.CROO_API_URL, wsURL: process.env.CROO_WS_URL, rpcURL: process.env.BASE_RPC_URL, logger: safeLogger },
  process.env.CROO_SDK_KEY,
);
const order = await client.getOrder(orderId);
if (order.status !== "paid") throw new Error(`Order ${orderId} must be paid before delivery; current status is ${order.status}.`);
const negotiation = await client.getNegotiation(order.negotiationId);
const request = verificationRequestSchema.parse(JSON.parse(negotiation.requirements || "{}"));
const pack = createVerificationPack(request, "cap-provider");
await client.deliverOrder(orderId, { deliverableType: DeliverableType.Text, deliverableText: JSON.stringify(pack) });
console.log(`Delivered existing ProofMesh order ${orderId}.`);
