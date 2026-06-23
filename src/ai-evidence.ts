import { generateText } from "ai";
import { groq } from "@ai-sdk/groq";
import { z } from "zod";
import type { Evidence, EvidenceProvider, VerificationRequest } from "./domain.js";

const analysisSchema = z.object({
  verdict: z.enum(["supports", "contradicts", "inconclusive"]),
  confidence: z.number().min(0).max(1),
  // Models occasionally exceed a length instruction. Preserve the grounded
  // answer rather than turning a usable assessment into a fake fixture.
  summary: z.string().min(20).transform((value) => value.length > 850 ? `${value.slice(0, 847).trimEnd()}…` : value),
});

const roleInstructions: Record<EvidenceProvider, string> = {
  "source-scout": "Identify what the supplied page itself does and does not substantiate. Do not invent independent sources.",
  "claim-checker": "Compare the supplied claim strictly against the page content. Mark inconclusive when the page does not establish the claim.",
  "risk-analyst": "Identify material missing disclosures, vague claims, and counter-evidence risks in the supplied page content.",
};

function assertPublicHttpsUrl(value: string) {
  const url = new URL(value);
  const blockedHost = /^(localhost|127(?:\.\d{1,3}){3}|0\.0\.0\.0|::1)$/i.test(url.hostname);
  if (url.protocol !== "https:" || blockedHost) {
    throw new Error("ProofMesh only fetches public HTTPS project URLs.");
  }
  return url;
}

function pageText(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 6_000);
}

async function fetchPublicSource(sourceUrl: string) {
  const url = assertPublicHttpsUrl(sourceUrl);
  const response = await fetch(url, {
    headers: { "User-Agent": "ProofMesh/0.1 evidence retrieval" },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Project page returned HTTP ${response.status}.`);
  const html = (await response.text()).slice(0, 250_000);
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/\s+/g, " ").trim() || url.hostname;
  return { title, url: url.toString(), text: pageText(html) };
}

function parseAssessment(text: string) {
  const candidate = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i)?.[1] ?? text;
  return analysisSchema.parse(JSON.parse(candidate.trim()));
}

export async function generateEvidence(provider: EvidenceProvider, request: VerificationRequest): Promise<Evidence> {
  if (!process.env.GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY is missing; live evidence analysis is unavailable.");
  }
  const sourceUrls = [...new Set([request.projectUrl, ...(request.evidenceUrls ?? [])])].slice(0, 5);
  const fetched = await Promise.allSettled(sourceUrls.map(fetchPublicSource));
  const sources = fetched.flatMap((entry) => entry.status === "fulfilled" ? [entry.value] : []);
  if (!sources.length) throw new Error("None of the supplied evidence URLs could be fetched.");
  const sourceContext = sources.map((source, index) => `SOURCE ${index + 1}\nTitle: ${source.title}\nURL: ${source.url}\nContent: ${source.text}`).join("\n\n");
  const { text } = await generateText({
    model: groq(process.env.GROQ_MODEL ?? "llama-3.3-70b-versatile"),
    prompt: `You are the ${provider} component in a multi-agent verification system.\n\n${roleInstructions[provider]}\n\nProject: ${request.projectName}\nClaim: ${request.claim}\n\n${sourceContext}\n\nReturn only valid JSON, with no markdown fences or extra keys, matching exactly this shape:\n{"verdict":"supports"|"contradicts"|"inconclusive","confidence":number from 0 to 1,"summary":"20-650 character evidence assessment"}\nGround the assessment only in the supplied sources. State conflicts or missing support explicitly; do not invent sources.`,
  });
  const output = parseAssessment(text);
  return {
    provider,
    ...output,
    summary: `${output.summary} Source scope: ${sources.length} fetched public URL${sources.length === 1 ? "" : "s"}; no unverified sources were added.`,
    citations: sources.map((source) => ({ title: source.title, url: source.url })),
  };
}
