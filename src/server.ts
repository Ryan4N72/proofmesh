import "dotenv/config";
import express from "express";
import { AgentClient } from "@croo-network/sdk";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { verificationRequestSchema } from "./domain.js";
import { generateEvidence } from "./ai-evidence.js";
import { createEvidenceFixture, createVerificationPack } from "./verification.js";
import { createPilotStore, pilotRecordSchema } from "./pilot-store.js";

const app = express();
app.use(express.json({ limit: "64kb" }));

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const pilotStore = createPilotStore(path.join(currentDirectory, "../data"));
app.use(express.static(path.join(currentDirectory, "../public")));

app.get("/health", (_request, response) => {
  const upstreamEnabled = process.env.PROOFMESH_ENABLE_UPSTREAM_PAYMENTS === "true";
  response.json({
    status: "ok",
    service: "proofmesh",
    mode: upstreamEnabled ? "cap-upstream" : "cap-pilot",
    upstreamEnabled,
    upstreamMinimumUsdc: "0.009",
  });
});

app.get("/v1/cap-orders/:orderId", async (request, response) => {
  const orderId = request.params.orderId;
  if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(orderId)) {
    return response.status(400).json({ error: "Enter a valid CAP order UUID." });
  }
  if (!process.env.CROO_API_URL || !process.env.CROO_WS_URL || (!process.env.CROO_REQUESTER_SDK_KEY && !process.env.CROO_SDK_KEY)) {
    return response.status(503).json({ error: "CAP order lookup is not configured on this local server." });
  }

  try {
    const config = { baseURL: process.env.CROO_API_URL, wsURL: process.env.CROO_WS_URL, rpcURL: process.env.BASE_RPC_URL };
    let client: AgentClient | undefined;
    let lookupScope: "buyer" | "provider" = "buyer";
    let order;
    if (process.env.CROO_REQUESTER_SDK_KEY) {
      client = new AgentClient(config, process.env.CROO_REQUESTER_SDK_KEY);
      try {
        order = await client.getOrder(orderId);
      } catch {
        client = undefined;
      }
    }
    if (!client || !order) {
      if (!process.env.CROO_SDK_KEY) throw new Error("This order is not accessible to the configured Buyer or Provider.");
      client = new AgentClient(config, process.env.CROO_SDK_KEY);
      order = await client.getOrder(orderId);
      lookupScope = "provider";
    }
    let deliveryPreview: string | undefined;
    let deliveryPack: unknown;
    try {
      const delivery = await client.getDelivery(orderId);
      deliveryPreview = delivery.deliverableText.slice(0, 240);
      try {
        const parsedDelivery = JSON.parse(delivery.deliverableText) as { schemaVersion?: unknown };
        // Other CAP providers can return arbitrary text. Only expose a structured
        // document when it is a ProofMesh delivery with the expected schema marker.
        if (parsedDelivery.schemaVersion === "proofmesh/v1") deliveryPack = parsedDelivery;
      } catch {
        // Plain-text deliveries remain available via deliveryPreview.
      }
    } catch {
      // Delivery is optional while an order is still in progress.
    }
    return response.json({
      orderId: order.orderId,
      negotiationId: order.negotiationId,
      status: order.status,
      priceUsdc: (Number(order.price) / 1_000_000).toFixed(3),
      txHash: order.payTxHash || null,
      hasDelivery: Boolean(deliveryPreview),
      deliveryPreview,
      deliveryPack,
      lookupMode: "read-only",
      lookupScope,
    });
  } catch (error) {
    return response.status(502).json({ error: error instanceof Error ? error.message : "CAP order lookup failed." });
  }
});

app.get("/v1/pilot-records", async (_request, response) => {
  try {
    return response.json(await pilotStore.read());
  } catch {
    return response.status(500).json({ error: "Could not load pilot evidence records." });
  }
});

app.post("/v1/pilot-records", async (request, response) => {
  const parsed = pilotRecordSchema.safeParse(request.body);
  if (!parsed.success) {
    return response.status(400).json({ error: "Invalid pilot evidence record.", details: parsed.error.flatten() });
  }
  try {
    await pilotStore.upsert(parsed.data);
    return response.status(201).json(parsed.data);
  } catch {
    return response.status(500).json({ error: "Could not save pilot evidence record." });
  }
});

app.post("/v1/verification-packs", async (request, response) => {
  const parsed = verificationRequestSchema.safeParse(request.body);
  if (!parsed.success) {
    return response.status(400).json({ error: "Invalid verification request", details: parsed.error.flatten() });
  }

  const roles = ["source-scout", "claim-checker", "risk-analyst"] as const;
  const evidence = await Promise.all(roles.map(async (role) => {
    try {
      return await generateEvidence(role, parsed.data);
    } catch {
      // The local sandbox is transparent about a failed live source analysis.
      return createEvidenceFixture(role, parsed.data);
    }
  }));
  return response.status(201).json(createVerificationPack(parsed.data, "demo", evidence));
});

const port = Number(process.env.PORT ?? 3000);
app.listen(port, () => {
  console.log(`ProofMesh demo API listening on http://localhost:${port}`);
});
