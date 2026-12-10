import { getDb } from "@/lib/db/mongo";
import { UserError } from "./poster";
import { PRICE_PER_SKIN, type PricingConfig } from "@/lib/pricing";

export const DEFAULT_PRICE_PER_SKIN = PRICE_PER_SKIN;
type PricingDoc = { _id: "pricing"; value: PricingConfig; updatedAt: Date; updatedBy: string };

const col = async () => (await getDb()).collection<PricingDoc>("settings");

export async function getPricingConfig(): Promise<PricingConfig> {
  const doc = await (await col()).findOne({ _id: "pricing" });
  return { pricePerSkin: Number(doc?.value?.pricePerSkin ?? DEFAULT_PRICE_PER_SKIN) };
}

export async function getPricingSafe(): Promise<PricingConfig> {
  try { return await getPricingConfig(); }
  catch (error) { console.error("getPricingConfig failed", error); return { pricePerSkin: DEFAULT_PRICE_PER_SKIN }; }
}

export async function getPricingMeta() {
  const doc = await (await col()).findOne({ _id: "pricing" }, { projection: { updatedAt: 1, updatedBy: 1 } });
  return doc ? { updatedAt: doc.updatedAt.toISOString(), updatedBy: doc.updatedBy } : null;
}

export async function savePricing(raw: unknown, by: string) {
  const pricePerSkin = Number((raw as { pricePerSkin?: unknown } | null)?.pricePerSkin);
  if (!Number.isFinite(pricePerSkin) || pricePerSkin < 0 || pricePerSkin > 10_000 || Math.round(pricePerSkin * 100) !== pricePerSkin * 100) {
    throw new UserError("ราคาต่อสกินต้องอยู่ระหว่าง 0–10,000 เครดิต และมีทศนิยมไม่เกิน 2 ตำแหน่ง");
  }
  const value = { pricePerSkin };
  await (await col()).updateOne({ _id: "pricing" }, { $set: { value, updatedAt: new Date(), updatedBy: by } }, { upsert: true });
  return value;
}
