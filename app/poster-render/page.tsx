import { createHmac, timingSafeEqual } from "node:crypto";
import { notFound } from "next/navigation";
import { CatalogProvider } from "@/components/shared/catalog-provider";
import { getCatalogChangesSafe } from "@/lib/server/catalog";
import { PosterRenderClient } from "./poster-render-client";

function decode(value: string) {
  return JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as Parameters<typeof PosterRenderClient>[0];
}

function validSignature(data: string, sig: string) {
  const expected = createHmac("sha256", process.env.AUTH_SECRET ?? "poster-render-secret").update(data).digest("base64url");
  const a = Buffer.from(expected);
  const b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b);
}

export default async function PosterRenderPage({ searchParams }: { searchParams: Promise<{ data?: string; sig?: string }> }) {
  const { data, sig } = await searchParams;
  if (!data || !sig || !validSignature(data, sig)) notFound();
  let payload: Parameters<typeof PosterRenderClient>[0];
  try { payload = decode(data); } catch { notFound(); }
  return <CatalogProvider changes={await getCatalogChangesSafe()}><PosterRenderClient {...payload} /></CatalogProvider>;
}
