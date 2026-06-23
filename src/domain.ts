import { z } from "zod";

const publicHttpsUrl = z.string().url().refine((value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !/^(localhost|127(?:\.\d{1,3}){3}|0\.0\.0\.0|::1)$/i.test(url.hostname);
  } catch {
    return false;
  }
}, "Use a public HTTPS URL.");

export const verificationRequestSchema = z.object({
  projectName: z.string().trim().min(2).max(120),
  projectUrl: publicHttpsUrl,
  claim: z.string().trim().min(10).max(1_000),
  requestedBy: z.string().trim().min(2).max(120).optional(),
  evidenceUrls: z.array(publicHttpsUrl).max(4).optional(),
});

export type VerificationRequest = z.infer<typeof verificationRequestSchema>;

export type EvidenceProvider = "source-scout" | "claim-checker" | "risk-analyst";

export type Evidence = {
  provider: EvidenceProvider;
  verdict: "supports" | "contradicts" | "inconclusive";
  confidence: number;
  summary: string;
  citations: Array<{ title: string; url: string }>;
};

export type VerificationPack = {
  schemaVersion: "proofmesh/v1";
  request: VerificationRequest;
  overallVerdict: "supported" | "contested" | "insufficient-evidence";
  confidence: number;
  executiveSummary: string;
  evidence: Evidence[];
  disagreements: string[];
  provenance: {
    generatedAt: string;
    executionMode: "demo" | "cap-pilot" | "cap-provider";
    providerIds: EvidenceProvider[];
  };
  receipt: {
    receiptId: string;
    mode: "demo" | "cap-pilot" | "cap-provider";
    settlement: "simulated" | "partial-on-chain" | "on-chain";
    totalPriceUsdc: string;
    lines: Array<{
      label: string;
      role: "buyer" | "orchestrator" | "evidence" | "delivery";
      amountUsdc: string;
      status: "ready" | "simulated" | "paid" | "delivered";
      detail: string;
    }>;
  };
};
