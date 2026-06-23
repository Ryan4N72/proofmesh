import "dotenv/config";
import { AgentClient, DeliverableType, EventType } from "@croo-network/sdk";
import type { EvidenceProvider } from "./domain.js";
import { verificationRequestSchema } from "./domain.js";
import { generateEvidence } from "./ai-evidence.js";
import { safeLogger } from "./safe-logger.js";
import { createEvidenceFixture } from "./verification.js";

const role = (process.argv[2] ?? process.env.EVIDENCE_PROVIDER_ROLE) as EvidenceProvider | undefined;
const keyByRole: Record<EvidenceProvider, string> = {
  "source-scout": "CROO_SOURCE_SCOUT_SDK_KEY",
  "claim-checker": "CROO_CLAIM_CHECKER_SDK_KEY",
  "risk-analyst": "CROO_RISK_LENS_SDK_KEY",
};

if (!role || !(role in keyByRole)) {
  throw new Error("Set EVIDENCE_PROVIDER_ROLE or use: npm run evidence-provider -- source-scout|claim-checker|risk-analyst");
}
// External counterparties keep their SDK keys private. ProofMesh only needs
// their public service IDs in order to purchase a service.
const sdkKey = process.env.EVIDENCE_PROVIDER_SDK_KEY ?? process.env[keyByRole[role]];
if (!sdkKey || !process.env.CROO_API_URL || !process.env.CROO_WS_URL) {
  throw new Error(`Missing CROO configuration for ${role}.`);
}

const client = new AgentClient(
  { baseURL: process.env.CROO_API_URL, wsURL: process.env.CROO_WS_URL, rpcURL: process.env.BASE_RPC_URL, logger: safeLogger },
  sdkKey,
);
const stream = await client.connectWebSocket();

stream.on(EventType.NegotiationCreated, async (event) => {
  try {
    await client.acceptNegotiation(event.negotiation_id!);
    console.log(`${role} accepted negotiation ${event.negotiation_id}.`);
  } catch (error) {
    // A transient paymaster / AA error must not take the provider offline.
    console.error(`${role} could not accept negotiation ${event.negotiation_id}`, error);
  }
});

stream.on(EventType.OrderPaid, async (event) => {
  try {
    const order = await client.getOrder(event.order_id!);
    const negotiation = await client.getNegotiation(order.negotiationId);
    const request = verificationRequestSchema.parse(JSON.parse(negotiation.requirements || "{}"));
    const evidence = await generateEvidence(role, request).catch((error) => {
      console.warn(`${role} is using an explicitly labelled demo fallback`, error instanceof Error ? error.message : error);
      return createEvidenceFixture(role, request);
    });
    await client.deliverOrder(event.order_id!, { deliverableType: DeliverableType.Text, deliverableText: JSON.stringify(evidence) });
    console.log(`${role} delivered evidence for ${event.order_id}.`);
  } catch (error) {
    console.error(`${role} could not deliver evidence`, error);
  }
});

process.on("SIGINT", () => { stream.close(); process.exit(0); });
console.log(`${role} evidence provider is online.`);
