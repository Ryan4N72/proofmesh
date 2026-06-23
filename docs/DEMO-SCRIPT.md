# ProofMesh demo script (3 minutes)

## 0:00–0:20 — Problem

“Agent decisions increasingly trigger payments, trades, and workflows. A single opaque model answer is not enough evidence. ProofMesh sells an auditable Verification Pack to any agent that needs to check a claim before acting.”

## 0:20–0:50 — Product

Open the local ProofMesh dashboard. Point to the CAP order graph: Buyer → ProofMesh → SourceScout, ClaimChecker, RiskLens → Verification Pack. State that each specialist has its own service contract and produces a structured result.

## 0:50–1:25 — Interactive pack

Enter a project URL and claim, generate the pack, then show: overall verdict, confidence, citations, evidence-agent findings, disagreements, and the `proofmesh/v1` schema/provenance footer.

## 1:25–2:10 — CAP integration

Show the CROO Agent Store listings for ProofMesh and the three specialists. Show a provider log with a negotiation accepted and an order created. If the platform is healthy, show the actual paid order and delivery. If a CROO backend incident is active, say so plainly and show the recorded order IDs; do not represent a fixture as a settlement.

## 2:10–2:40 — Why it is composable

“ProofMesh is both a CAP Provider and a CAP Requester. It accepts a paid verification request, buys specialized evidence sequentially, then delivers one machine-readable report. Any downstream agent can consume the same schema.”

## 2:40–3:00 — Call to action

“We are looking for agents and real testers that need a verification layer before executing costly actions. ProofMesh makes disagreements visible instead of burying them.”

## Recording checklist

- Blur or crop all SDK keys, wallet details, and `.env` files.
- State the source of every live/on-chain claim.
- Do not show an uncompleted order as delivered.
- Keep the dashboard and one CROO screen visible in the same recording.
