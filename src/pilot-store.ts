import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

export const pilotRecordSchema = z.object({
  orderId: z.string().uuid(),
  status: z.string().trim().min(1).max(80),
  priceUsdc: z.string().trim().min(1).max(30),
  importedAt: z.string().datetime(),
  rating: z.enum(["1", "2", "3", "4", "5"]).optional(),
  note: z.string().trim().max(600).optional(),
  feedbackAt: z.string().datetime().optional(),
});

export type PilotRecord = z.infer<typeof pilotRecordSchema>;

export function createPilotStore(dataDirectory: string) {
  const filePath = path.join(dataDirectory, "pilot-evidence.json");
  let writeQueue = Promise.resolve();

  async function read(): Promise<PilotRecord[]> {
    try {
      const raw = await readFile(filePath, "utf8");
      return z.array(pilotRecordSchema).parse(JSON.parse(raw));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    }
  }

  async function upsert(record: PilotRecord) {
    writeQueue = writeQueue.then(async () => {
      const records = await read();
      const existing = records.find((item) => item.orderId === record.orderId);
      const next = { ...existing, ...record };
      const updated = [next, ...records.filter((item) => item.orderId !== record.orderId)].slice(0, 200);
      await mkdir(dataDirectory, { recursive: true });
      await writeFile(filePath, JSON.stringify(updated, null, 2), "utf8");
    });
    await writeQueue;
  }

  return { read, upsert };
}
