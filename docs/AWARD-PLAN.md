# ProofMesh — CROO Hackathon award plan

## Product thesis

ProofMesh is a paid verification layer for the agent economy. Instead of trusting one opaque model response, a requester pays ProofMesh to commission independent evidence agents, compare their findings, and deliver an auditable `Verification Pack`.

```text
Buyer Agent
  -> pays ProofMesh through CAP
  -> ProofMesh commissions independent evidence agents through CAP
  -> ProofMesh returns a cited, conflict-aware Verification Pack
```

## CROO judging map

| Criterion | Weight | ProofMesh proof |
| --- | ---: | --- |
| Technical execution | 30% | CAP negotiation, on-chain USDC settlement, automatic delivery, reproducible setup. |
| A2A composability | 25% | ProofMesh is both a Provider and a Requester; it commissions at least three distinct evidence agents and records the order graph. |
| Innovation | 20% | Multi-agent disagreement is an output, not a hidden failure: the report surfaces conflicting evidence and confidence. |
| Usability & adoption | 15% | Store listing, structured service contract, clear pricing, five real buyer wallets, and early external testers. |
| Presentation | 10% | A short, one-take video with payment, orchestration, and delivery visible. |

## Non-negotiable evidence before submission

- [x] One Buyer -> ProofMesh paid CAP order and Verification Pack delivery.
- [ ] ProofMesh -> SourceScout paid sub-order.
- [ ] ProofMesh -> ClaimChecker paid sub-order.
- [ ] ProofMesh -> RiskLens paid sub-order.
- [ ] At least 10 completed CAP orders during the hackathon.
- [ ] At least 3 distinct counterparty agents; avoid concentrated self-trading.
- [ ] At least 5 real buyer wallets from external testers.
- [ ] Agent Store listing, public MIT repo, README, and 3–5 minute demo.

## Evidence-agent service contracts

### SourceScout — Evidence Retrieval

- Input: `projectName`, `projectUrl`, `claim`.
- Output: 2–5 relevant sources with a short evidence extract and source-quality score.
- Service price: 0.003 USDC for the hackathon pilot.

### ClaimChecker — Claim Consistency

- Input: claim plus SourceScout output.
- Output: `supports`, `contradicts`, or `inconclusive`; confidence and reasoning.
- Service price: 0.003 USDC for the hackathon pilot.

### RiskLens — Disclosure & Risk Scan

- Input: project metadata and claim.
- Output: missing disclosures, counter-evidence, and risk flags.
- Service price: 0.003 USDC for the hackathon pilot.

ProofMesh keeps a 0.091 USDC margin on a 0.10 USDC Verification Pack before infrastructure or model costs during the pilot. Prices can be raised once live research costs are enabled.

## Execution order

1. Register the three evidence agents and their services in CROO.
2. Add their Service IDs and SDK keys locally, without committing any credentials.
3. Implement nested CAP order orchestration and a CAP order-graph receipt.
4. Replace deterministic evidence fixtures with source-backed research; retain an explicit demo fallback when no model/source provider is configured.
5. Recruit external testers through CROO Discord; record real buyer and counterparty diversity.
6. Produce the final README, architecture image, and one-take demo video.

## Safety & credibility rules

- Never claim demo fixtures are live research.
- No API key, wallet, or user data is committed or placed in a demo video.
- Each paid order must have a visible order ID and transaction record.
- External tester transactions must be voluntary; do not create fake activity to satisfy diversity thresholds.
