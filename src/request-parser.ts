import { verificationRequestSchema } from "./domain.js";

export function parseCrooVerificationRequest(requirements: string | undefined, requesterAgentId: string) {
  const raw = JSON.parse(requirements || "{}");
  let candidate: Record<string, unknown> = raw;

  if (raw && typeof raw === "object" && raw.data && typeof raw.data === "object") {
    candidate = raw.data as Record<string, unknown>;
  } else if (raw && typeof raw === "object" && typeof raw.text === "string") {
    try {
      const parsed = JSON.parse(raw.text);
      if (parsed && typeof parsed === "object") candidate = parsed as Record<string, unknown>;
    } catch {
      // CROO Store's free-form requirement field. Deliver a transparent
      // insufficient-information pack instead of leaving a paid order stuck.
      candidate = {
        projectName: "CROO Store request",
        projectUrl: "https://example.com",
        claim: `Buyer free-form request: ${raw.text}`,
      };
    }
  }

  return verificationRequestSchema.parse({
    ...candidate,
    requestedBy: typeof candidate.requestedBy === "string" ? candidate.requestedBy : requesterAgentId,
  });
}
