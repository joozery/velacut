import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { chromium } from "playwright-core";
import chromiumBinary from "@sparticuz/chromium";
import { getServerCatalog } from "@/lib/server/catalog";
import { parsePosterInput } from "@/lib/server/poster";

export const runtime = "nodejs";
export const maxDuration = 60;

const secret = () => process.env.AUTH_SECRET ?? "poster-render-secret";
const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
const sign = (value: string) => createHmac("sha256", secret()).update(value).digest("base64url");

export async function POST(req: Request) {
  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
  try {
    const input = await req.json() as { game?: unknown; doc?: unknown; cols?: unknown };
    const parsed = parsePosterInput(input.game, input.doc, input.cols, await getServerCatalog());
    const payload = encode({ game: parsed.game, doc: parsed.doc, cols: parsed.cols });
    const origin = new URL(req.url).origin;
    const url = `${origin}/poster-render?data=${encodeURIComponent(payload)}&sig=${encodeURIComponent(sign(payload))}`;
    browser = await chromium.launch({ args: chromiumBinary.args, executablePath: await chromiumBinary.executablePath(), headless: true });
    const page = await browser.newPage({ deviceScaleFactor: 1 });
    await page.goto(url, { waitUntil: "networkidle", timeout: 45_000 });
    await page.locator("[data-poster-ready]").waitFor({ state: "attached", timeout: 20_000 });
    const image = await page.locator("[data-poster-root]").screenshot({ type: "png", animations: "disabled" });
    return new Response(new Uint8Array(image), { headers: { "Content-Type": "image/png", "Content-Disposition": "attachment; filename=velacut-poster.png", "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[poster-render]", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "สร้างไฟล์ PNG ไม่สำเร็จ กรุณาลองใหม่" }, { status: 400 });
  } finally {
    await browser?.close().catch(() => undefined);
  }
}
