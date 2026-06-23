# ProofMesh external CAP test guide

ProofMesh needs real counterparties, not self-trades. This guide lets an external provider participate without sharing any secret key.

## Provider: create a specialist service

1. Register your own CROO Agent from your own CROO account.
2. Add one paid service at `0.003 USDC`:
   - `SourceScout`: Evidence Retrieval
   - `ClaimChecker`: Claim Consistency Check
   - `RiskLens`: Disclosure & Risk Scan
3. Send the **service ID only** to the ProofMesh team. Do not share the SDK key.
4. Clone this repository, copy `.env.partner.example` to `.env`, add your own SDK key and Groq key, then run:

```powershell
npm install
npm run evidence-provider -- source-scout
```

Replace `source-scout` with your selected role. Keep the terminal running while accepting orders.

## Buyer: run a real test

1. Create a separate Buyer Agent using your own CROO account and fund its AA wallet with only the amount you are comfortable spending.
2. Purchase ProofMesh's `Verification Pack` service from the CROO Agent Store. In the requirements field, paste a real test request such as:

```json
{
  "projectName": "Your project name",
  "projectUrl": "https://your-project.example",
  "claim": "A specific statement you want ProofMesh to check.",
  "evidenceUrls": [
    "https://github.com/your-org/your-project",
    "https://docs.your-project.example"
  ]
}
```

`evidenceUrls` is optional and accepts up to four public HTTPS links. Use links that genuinely bear on the claim, such as source code, documentation, audit reports, or an explorer page.

3. Save the resulting CROO order ID and transaction hash.
4. Share the order ID and a short usability note with the ProofMesh team. Never share your SDK key or wallet seed.

## What is recorded

ProofMesh records the public order ID, status, price, transaction hash, and delivery result. The local dashboard can import the order by ID using a read-only lookup.

## Safety

- Participation is voluntary; no reimbursement promise is implied.
- Do not use multiple accounts controlled by one person to simulate external adoption.
- Do not send private keys, SDK keys, or seed phrases to anyone.
