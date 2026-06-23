import type { Evidence, EvidenceProvider, VerificationPack, VerificationRequest } from "./domain.js";

const PROVIDERS: Array<{ id: EvidenceProvider; role: string }> = [
  { id: "source-scout", role: "maps the public sources that bear on the claim" },
  { id: "claim-checker", role: "checks whether the supplied claim matches the available evidence" },
  { id: "risk-analyst", role: "looks for missing disclosures and counter-evidence" },
];

export function createEvidenceFixture(provider: EvidenceProvider, request: VerificationRequest): Evidence {
  const index = PROVIDERS.findIndex((candidate) => candidate.id === provider);
  const definition = PROVIDERS[index];
  if (!definition || index < 0) throw new Error(`Unsupported evidence provider: ${provider}`);
  return {
    provider,
    verdict: index === 2 ? "inconclusive" : "supports",
    confidence: index === 0 ? 0.78 : index === 1 ? 0.71 : 0.54,
    summary: `Demo ${provider} ${definition.role}. Live mode will replace this deterministic fixture with a paid CAP counterparty result.`,
    citations: [
      ...(request.evidenceUrls ?? []).map((url, sourceIndex) => ({ title: `Supplied evidence source ${sourceIndex + 1}`, url })),
      { title: `${request.projectName} — supplied project URL`, url: request.projectUrl },
    ],
  };
}

export function createVerificationPack(
  request: VerificationRequest,
  mode: "demo" | "cap-pilot" | "cap-provider" = "demo",
  suppliedEvidence?: Evidence[],
): VerificationPack {
  const evidence = suppliedEvidence ?? PROVIDERS.map(({ id }) => createEvidenceFixture(id, request));
  const average = evidence.reduce((total, item) => total + item.confidence, 0) / evidence.length;
  const supporting = evidence.filter((item) => item.verdict === "supports");
  const contradicting = evidence.filter((item) => item.verdict === "contradicts");
  const inconclusive = evidence.filter((item) => item.verdict === "inconclusive");
  const overallVerdict = contradicting.length
    ? "contested"
    : supporting.length >= 2
      ? "supported"
      : "insufficient-evidence";
  const fixtureUsed = evidence.some((item) => item.summary.startsWith("Demo "));
  const sourceCount = new Set([request.projectUrl, ...(request.evidenceUrls ?? [])]).size;
  const disagreements = [
    ...contradicting.map((item) => `${item.provider} found evidence that contradicts or materially qualifies the claim.`),
    ...inconclusive.map((item) => `${item.provider} could not establish the claim from the supplied sources.`),
    ...(fixtureUsed ? ["At least one evidence role used a clearly labelled fallback; treat that role as non-independent pilot evidence."] : []),
  ];
  const summaryPrefix = mode === "cap-pilot"
    ? "A paid CAP pilot delivered this Verification Pack. Buyer payment and ProofMesh delivery are on-chain; upstream specialist-agent settlement is disabled."
    : mode === "cap-provider"
      ? "A paid CAP workflow delivered this Verification Pack with upstream specialist-agent settlement."
      : "This local demonstration did not move USDC.";

  return {
    schemaVersion: "proofmesh/v1",
    request,
    overallVerdict,
    confidence: Number(average.toFixed(2)),
    executiveSummary: `${summaryPrefix} ${supporting.length} of ${evidence.length} evidence roles support the claim, ${contradicting.length} contradict it, and ${inconclusive.length} are inconclusive across ${sourceCount} supplied public source${sourceCount === 1 ? "" : "s"}.`,
    evidence,
    disagreements,
    provenance: {
      generatedAt: new Date().toISOString(),
      executionMode: mode,
      providerIds: PROVIDERS.map(({ id }) => id),
    },
    receipt: {
      receiptId: `demo-${Date.now().toString(36)}`,
      mode,
      settlement: mode === "demo" ? "simulated" : mode === "cap-pilot" ? "partial-on-chain" : "on-chain",
      totalPriceUsdc: mode === "cap-pilot" ? "0.100" : "0.109",
      lines: [
        { label: "Buyer → ProofMesh", role: "buyer", amountUsdc: "0.100", status: mode === "demo" ? "simulated" : "paid", detail: "Verification Pack purchase" },
        { label: "ProofMesh → SourceScout", role: "evidence", amountUsdc: "0.003", status: mode === "cap-provider" ? "paid" : "simulated", detail: mode === "cap-pilot" ? "Internal Safe Mode evidence — no CAP payment" : "Evidence retrieval" },
        { label: "ProofMesh → ClaimChecker", role: "evidence", amountUsdc: "0.003", status: mode === "cap-provider" ? "paid" : "simulated", detail: mode === "cap-pilot" ? "Internal Safe Mode evidence — no CAP payment" : "Claim consistency check" },
        { label: "ProofMesh → RiskLens", role: "evidence", amountUsdc: "0.003", status: mode === "cap-provider" ? "paid" : "simulated", detail: mode === "cap-pilot" ? "Internal Safe Mode evidence — no CAP payment" : "Disclosure and risk scan" },
        { label: "ProofMesh → Buyer", role: "delivery", amountUsdc: "0.000", status: "delivered", detail: "Structured Verification Pack" },
      ],
    },
  };
}
