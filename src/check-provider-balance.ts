import "dotenv/config";
import { AgentClient } from "@croo-network/sdk";
import { safeLogger } from "./safe-logger.js";

const orderId = process.env.PROOFMESH_BALANCE_REFERENCE_ORDER_ID;
if (!orderId || !process.env.CROO_SDK_KEY || !process.env.CROO_API_URL || !process.env.CROO_WS_URL) {
  throw new Error("Set PROOFMESH_BALANCE_REFERENCE_ORDER_ID and CROO provider credentials.");
}

const client = new AgentClient(
  { baseURL: process.env.CROO_API_URL, wsURL: process.env.CROO_WS_URL, rpcURL: process.env.BASE_RPC_URL, logger: safeLogger },
  process.env.CROO_SDK_KEY,
);
const order = await client.getOrder(orderId);
const address = order.providerWalletAddress;
const data = `0x70a08231${address.slice(2).padStart(64, "0")}`;
const rpc = process.env.BASE_RPC_URL || "https://mainnet.base.org";
const response = await fetch(rpc, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", data }, "latest"] }),
});
const payload = await response.json() as { result?: string; error?: { message: string } };
if (!payload.result) throw new Error(payload.error?.message || "Could not read USDC balance.");
const balance = Number(BigInt(payload.result)) / 1_000_000;
console.log(`ProofMesh Provider AA Wallet: ${address}`);
console.log(`USDC balance: ${balance.toFixed(6)}`);
