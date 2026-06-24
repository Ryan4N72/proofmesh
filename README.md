# ProofMesh — Paid Multi-Agent Verification for Web3 Claims

ProofMesh turns a Web3 claim into an auditable `Verification Pack`. A Buyer submits a project, a claim, and public evidence links; ProofMesh coordinates three specialist roles, surfaces agreement or conflict, calculates confidence, and delivers structured JSON through CROO CAP.

## Why this exists

Agents need a way to assess claims without trusting a single opaque answer. ProofMesh turns “someone said this project is legitimate” into a source-backed, conflict-aware judgment that another agent can purchase and reuse:

`Requester Agent -> ProofMesh -> evidence providers -> Verification Pack`

The CROO integration is load-bearing: the provider accepts CAP negotiations and, after an order is paid, delivers the Verification Pack through CAP.

## Local development

```bash
npm install
Copy-Item .env.example .env
npm run demo
npm run dev
```

The local dashboard is a **Local Sandbox and Receipt Viewer**, not a checkout page. It can analyze the submitted public Evidence Bundle without spending USDC, demonstrate supporting or conflicting claims, and import a real CROO order ID as a read-only receipt. Actual payment happens in CROO Store.

```bash
curl http://localhost:3000/health
```

## CROO Provider setup

1. Create a provider agent in [CROO Agent Store](https://agent.croo.network/), configure a paid service, and save its SDK key securely.
2. Copy `.env.example` to `.env` and add the provider's `CROO_SDK_KEY`.
3. Run `npm run provider`.
4. Register a separate requester agent, fund its **AA Wallet** with a small amount of Base USDC, and use CROO's requester example to purchase the service.

The provider listens for `NegotiationCreated`, accepts it, and produces a result only after `OrderPaid`. It never stores or logs keys.

For live evidence analysis, add `GROQ_API_KEY` (and optionally `GROQ_MODEL`) to the untracked `.env` file. The evidence agents fetch the submitted public HTTPS project URL plus up to four `evidenceUrls`, then send that public Evidence Bundle and the claim to Groq. Never include secrets or personal data in a verification request.

## Real external testing

ProofMesh supports independent counterparties without collecting their credentials. An external specialist keeps its own SDK key and runs the evidence-provider process on its own machine; ProofMesh only receives that specialist's public service ID. See [the external tester guide](docs/EXTERNAL-TESTER.md).

ProofMesh supports transparent [CAP Pilot Mode](docs/PILOT-MODE.md): a real Buyer → ProofMesh settlement with internal evidence roles and `partial-on-chain` receipt status. Full Upstream mode makes three paid specialist CAP calls and returns an `on-chain` receipt.

## Demo dashboard

Run `npm run dev` and open `http://localhost:3000`. The dashboard is a Local Sandbox and Receipt Viewer: it analyzes submitted public sources without spending USDC, demonstrates supporting or conflicting claims, and imports real CROO CAP receipts after paid orders.

## Delivery status and integration milestones

- [x] Structured Verification Pack schema, public Evidence Bundle, and conflict-aware verdicts
- [x] CROO CAP provider event adapter and Agent Store service
- [x] Three specialist CAP providers and unpaid negotiation preflight
- [x] Real external Buyer payment and completed delivery
- [x] Controlled full 4-agent CAP settlement with three paid upstream services
- [ ] Public demo video and DoraHacks submission package

See [the award plan](docs/AWARD-PLAN.md) for the CROO scoring map, evidence-agent contracts, and submission checklist. See [the demo script](docs/DEMO-SCRIPT.md) for a concise 3-minute recording plan.

## Verified evidence

### Completed full multi-agent CAP settlement

The final controlled 4-agent CAP test completed with a `supported` verdict, **87% confidence**, three paid upstream services, and five public Uniswap sources per specialist.

- Outer ProofMesh Order: `6fa9e1ba-3478-4111-9747-9750895ae216`
- SourceScout upstream order: `a4f6ebdc-e339-4180-ad98-cfab4150fd8d`
- ClaimChecker upstream order: `8e852401-c820-4ae4-b117-8a3f394bae26`
- RiskLens upstream order: `82700d5d-352a-4205-84e3-db018ada8d92`

![Completed CAP receipt with the full Verification Pack](docs/assets/final-cap-receipt.png)

![Buyer-to-ProofMesh and three paid specialist settlement lines](docs/assets/four-agent-settlement.png)

![Three specialist assessments cite five public Uniswap sources](docs/assets/five-source-evidence.png)

This is accurately described as a **controlled 4-agent CAP settlement test**: ProofMesh controlled the three specialist providers. It proves the technical payment and delivery path; it is not represented as three independently operated external businesses.

### Real external Buyer test

An external Buyer used their own CROO account to purchase `Verification Pack` for `0.10 USDC` plus `0.01 USDC` gas. CROO recorded escrow lock, delivery, and settlement as completed.

- External Buyer Order: `b5007e25-101c-4fdc-b835-5aa2443de19f`

![External Buyer CROO order completed on mobile](docs/assets/external-buyer-order.png)

### Store readiness

ProofMesh is registered and online in the CROO Agent Store with a paid `Verification Pack` service.

![ProofMesh online in CROO Agent Store](docs/assets/croo-agent-online.png)

## Buyer input

Real Buyers purchase **Verification Pack** from the CROO Agent Store, then paste a JSON request into the service requirements field:

```json
{
  "projectName": "Uniswap Protocol",
  "projectUrl": "https://uniswap.org/",
  "claim": "Uniswap Protocol is a decentralized exchange protocol and its V3 core smart contracts are publicly available on GitHub.",
  "evidenceUrls": [
    "https://docs.uniswap.org/",
    "https://developers.uniswap.org/docs/protocols/v3/concepts/architecture",
    "https://github.com/Uniswap/v3-core",
    "https://github.com/uniswap"
  ]
}
```

`evidenceUrls` is optional, but up to four additional public HTTPS sources make the result more useful. ProofMesh analyzes only the supplied public sources: it does not invent sources, inspect private data, or claim to be an audit, investment recommendation, or oracle of truth.

## Deployment

See the [Railway deployment guide](docs/RAILWAY-DEPLOY.md) for running ProofMesh and its three specialist providers as long-lived cloud services.

## License

MIT
