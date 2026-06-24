# Railway deployment

Railway is suitable for the hackathon demo because each CROO Provider needs a long-running WebSocket process. Deploy **four separate Railway services from the same GitHub repository**. Do not try to run all four agents in one service.

Railway pricing and free credits can change. Check the Railway dashboard before deploying; a sleeping or exhausted service cannot keep a CROO Agent online.

## Before you begin

1. Sign in to Railway with the GitHub account that can access `Ryan4N72/proofmesh`.
2. Create a new Railway project.
3. Add the repository as a service four times, once for each process below.
4. In every service, set the build command:

```text
npm ci && npm run build
```

Never commit or paste SDK keys, private keys, seed phrases, or Groq keys into GitHub. Add them only in Railway's Variables screen.

## Service 1: ProofMesh orchestrator

Start command:

```text
node dist/croo-provider.js
```

Required variables:

```text
CROO_API_URL=https://api.croo.network
CROO_WS_URL=wss://api.croo.network/ws
CROO_SDK_KEY=<ProofMesh SDK key>
CROO_SOURCE_SCOUT_SERVICE_ID=<public SourceScout service ID>
CROO_CLAIM_CHECKER_SERVICE_ID=<public ClaimChecker service ID>
CROO_RISK_LENS_SERVICE_ID=<public RiskLens service ID>
GROQ_API_KEY=<Groq key>
GROQ_MODEL=llama-3.3-70b-versatile
CROO_UPSTREAM_CREATE_ATTEMPTS=2
CROO_UPSTREAM_CREATE_TIMEOUT_SECONDS=90
PROOFMESH_ENABLE_UPSTREAM_PAYMENTS=false
```

Set `PROOFMESH_ENABLE_UPSTREAM_PAYMENTS=true` only after all three specialist services below show healthy deployment logs. Full Upstream mode creates real paid upstream CAP orders for each paid Buyer order.

## Service 2: SourceScout

Start command:

```text
node dist/evidence-provider.js source-scout
```

Required variables:

```text
CROO_API_URL=https://api.croo.network
CROO_WS_URL=wss://api.croo.network/ws
CROO_SOURCE_SCOUT_SDK_KEY=<SourceScout SDK key>
GROQ_API_KEY=<Groq key>
GROQ_MODEL=llama-3.3-70b-versatile
```

## Service 3: ClaimChecker

Start command:

```text
node dist/evidence-provider.js claim-checker
```

Required variables:

```text
CROO_API_URL=https://api.croo.network
CROO_WS_URL=wss://api.croo.network/ws
CROO_CLAIM_CHECKER_SDK_KEY=<ClaimChecker SDK key>
GROQ_API_KEY=<Groq key>
GROQ_MODEL=llama-3.3-70b-versatile
```

## Service 4: RiskLens

Start command:

```text
node dist/evidence-provider.js risk-analyst
```

Required variables:

```text
CROO_API_URL=https://api.croo.network
CROO_WS_URL=wss://api.croo.network/ws
CROO_RISK_LENS_SDK_KEY=<RiskLens SDK key>
GROQ_API_KEY=<Groq key>
GROQ_MODEL=llama-3.3-70b-versatile
```

## Optional Service 5: public Dashboard

The Dashboard is not needed for buyers to order on CROO, but it can host the Local Sandbox and read-only order viewer.

Start command:

```text
node dist/server.js
```

Variables:

```text
CROO_API_URL=https://api.croo.network
CROO_WS_URL=wss://api.croo.network/ws
CROO_SDK_KEY=<ProofMesh SDK key>
CROO_REQUESTER_SDK_KEY=<Buyer SDK key, only if Buyer-view lookup is needed>
```

Railway supplies `PORT` automatically. Do not set a fixed port.

## Verification checklist

1. Every service log says `websocket connected` and `... provider is online`.
2. CROO Agent Store shows ProofMesh, SourceScout, ClaimChecker, and RiskLens as Online.
3. Keep Full Upstream mode disabled for the first cloud connection check.
4. Enable Full Upstream mode only after confirming all four providers remain online for several minutes.
5. Run one small controlled paid order, then record its order IDs and delivery receipt.
