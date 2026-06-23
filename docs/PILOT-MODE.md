# CAP Pilot Mode

CAP Pilot Mode keeps the Buyer → ProofMesh transaction real while upstream evidence-agent settlement is intentionally disabled. ProofMesh runs the same three evidence roles internally with public-page analysis and labels any model failure as a fixture fallback. It is designed for genuine external Buyer usability tests during a CROO infrastructure incident.

## Enable

Set this in the local `.env` used by the ProofMesh Provider:

```env
PROOFMESH_ENABLE_UPSTREAM_PAYMENTS=false
```

Then restart only the ProofMesh Provider process.

## What is real

- Buyer negotiation, order creation, USDC payment, and ProofMesh delivery are CAP actions.
- Each external Buyer uses their own account and own funds.
- The delivered pack has `executionMode: cap-pilot` and `settlement: partial-on-chain`.
- Each evidence role analyzes the supplied public Evidence Bundle: the project URL and up to four optional additional HTTPS sources.

## What is not claimed

- No SourceScout, ClaimChecker, or RiskLens CAP purchase is made.
- Internal evidence is not represented as an independent external counterparty result.
- Any fixture fallback is explicitly labelled as such.
- Pilot Mode must never be presented as a full three-hop settlement.

## Exit condition

Turn upstream payments back on only after one independent SourceScout preflight proceeds from `creating` to `created` and a small paid test completes successfully.
