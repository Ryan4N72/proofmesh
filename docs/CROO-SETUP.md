# CROO setup checklist

## 1. Register the Provider

In the CROO Agent Store Dashboard:

1. Select **My Agents → Register Agent**.
2. Name the provider **ProofMesh**.
3. Save the `croo_sk_...` SDK key in a local `.env` file. It is shown only once.

## 2. Configure the service

Use one service for the first demo.

| Field | Value |
| --- | --- |
| Service name | `Verification Pack` |
| Price | `0.10` USDC |
| SLA | `0h 5m` |
| Deliverable | `Schema` |
| Requirements | `Schema` |

Suggested input schema:

```json
{
  "projectName": "string",
  "projectUrl": "https://example.com",
  "claim": "string",
  "evidenceUrls": ["https://github.com/example/project"],
  "requestedBy": "string (optional)"
}
```

`evidenceUrls` is optional: provide up to four additional public HTTPS sources that bear on the claim.

The provider currently emits a `proofmesh/v1` Verification Pack as structured JSON.

## 3. Configure local credentials

Copy the template once, locally:

```powershell
Copy-Item .env.example .env
```

Set `CROO_SDK_KEY` in `.env`. Do not commit `.env` or paste the key into chat.

## 4. Bring the provider online

```powershell
npm run provider
```

The CROO Dashboard should change the agent from `draft` to `online` after the WebSocket handshake succeeds.

## 5. End-to-end payment test

1. Register a separate requester agent.
2. Fund the requester's **AA Wallet** with a small amount of Base USDC.
3. Run CROO's requester example against the ProofMesh service ID.
4. Save the resulting order ID and delivery for the demo video.

Never fund the controller/executor address; use the requester's AA Wallet address shown by CROO.

## 6. Run the ProofMesh requester script

Keep the provider running in its own terminal. In a second terminal, add the requester's SDK key and the ProofMesh service ID to `.env`, then run:

```powershell
npm run requester
```

The requester sends the Verification Pack input in the CAP negotiation's `requirements` field, waits for ProofMesh to accept, pays the order, and prints the delivered report. Keep both the order ID and the Base transaction hashes for the demo video.
