import "dotenv/config";
import { AgentClient, DeliverableType } from "@croo-network/sdk";
import { purchaseEvidenceSequentially } from "./cap-orders.js";
import { parseCrooVerificationRequest } from "./request-parser.js";
import { safeLogger } from "./safe-logger.js";
import { createVerificationPack } from "./verification.js";

const orderId = process.env.PROOFMESH_RESUME_ORDER_ID;
const serviceIds = [
  process.env.CROO_SOURCE_SCOUT_SERVICE_ID,
  process.env.CROO_CLAIM_CHECKER_SERVICE_ID,
  process.env.CROO_RISK_LENS_SERVICE_ID,
].filter((serviceId): serviceId is string => Boolean(serviceId));

if (!orderId || !process.env.CROO_SDK_KEY || !process.env.CROO_API_URL || !process.env.CROO_WS_URL) {
  throw new Error("Set PROOFMESH_RESUME_ORDER_ID and CROO provider credentials before recovering an order.");
}
if (serviceIds.length !== 3) throw new Error("All three evidence service IDs are required.");

const client = new AgentClient(
  { baseURL: process.env.CROO_API_URL, wsURL: process.env.CROO_WS_URL, rpcURL: process.env.BASE_RPC_URL, logger: safeLogger },
  process.env.CROO_SDK_KEY,
);

const order = await client.getOrder(orderId);
const negotiation = await client.getNegotiation(order.negotiationId);
const request = parseCrooVerificationRequest(negotiation.requirements, order.requesterAgentId);
const evidence = await purchaseEvidenceSequentially(client, serviceIds, request);
const pack = createVerificationPack(request, "cap-provider", evidence);
await client.deliverOrder(orderId, { deliverableType: DeliverableType.Text, deliverableText: JSON.stringify(pack) });
console.log(`Recovered and delivered ProofMesh order ${orderId}.`);
