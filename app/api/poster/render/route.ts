import { createHmac } from "node:crypto";
import { existsSync } from "node:fs";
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

const localChromePath = () => {
  const candidates = [
    process.env.CHROME_PATH,
    process.env.LOCALAPPDATA && `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`,
    process.env.PROGRAMFILES && `${process.env.PROGRAMFILES}\\Google\\Chrome\\Application\\chrome.exe`,
    process.env["PROGRAMFILES(X86)"] && `${process.env["PROGRAMFILES(X86)"]}\\Google\\Chrome\\Application\\chrome.exe`,
  ].filter((path): path is string => Boolean(path));

  return candidates.find((path) => existsSync(path));
};

const browserLaunchOptions = async () => {
  // @sparticuz/chromium contains a Linux serverless binary. It cannot run on
  // Windows, so local development uses an installed Google Chrome instead.
  if (process.platform === "win32") {
    const executablePath = localChromePath();
    if (!executablePath) {
      throw new Error("ไม่พบ Google Chrome สำหรับสร้างรูปบน Windows (ตั้งค่า CHROME_PATH ได้)");
    }
    return { executablePath, args: ["--no-sandbox"] };
  }

  return {
    executablePath: await chromiumBinary.executablePath(),
    args: chromiumBinary.args,
  };
};

export async function POST(req: Request) {
  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
  try {
    const input = await req.json() as { game?: unknown; doc?: unknown; cols?: unknown };
    const parsed = parsePosterInput(input.game, input.doc, input.cols, await getServerCatalog());
    const payload = encode({ game: parsed.game, doc: parsed.doc, cols: parsed.cols });
    const origin = new URL(req.url).origin;
    const url = `${origin}/poster-render?data=${encodeURIComponent(payload)}&sig=${encodeURIComponent(sign(payload))}`;
    browser = await chromium.launch({ ...(await browserLaunchOptions()), headless: true });
    // ภาพต้นฉบับละเอียดพอ จึง render สูงสุด 3 เท่า — ป้ายใหญ่มากลดลงให้ไม่เกินราว 24 ล้านพิกเซล กัน RAM เต็ม
    const width = Math.min(3600, Math.max(1080, Math.min(parsed.cols, parsed.doc.skins.length) * 90));
    const cols = Math.min(parsed.cols, parsed.doc.skins.length);
    const height = Math.ceil(parsed.doc.skins.length / cols) * (width / cols) * 1.625 + width * 0.5; // ตารางสกิน + หัวป้ายโดยประมาณ
    const deviceScaleFactor = Math.min(3, Math.max(1, Math.sqrt(24_000_000 / (width * height))));
    const page = await browser.newPage({ deviceScaleFactor });
    await page.goto(url, { waitUntil: "networkidle", timeout: 45_000 });
    await page.locator("[data-poster-ready]").waitFor({ state: "attached", timeout: 20_000 });
    const image = await page.locator("[data-poster-root]").screenshot({ type: "png", animations: "disabled" });
    return new Response(new Uint8Array(image), { headers: { "Content-Type": "image/png", "X-Poster-Size": String(image.length), "Content-Disposition": "attachment; filename=velacut-poster.png", "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[poster-render]", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "สร้างไฟล์ PNG ไม่สำเร็จ กรุณาลองใหม่" }, { status: 400 });
  } finally {
    await browser?.close().catch(() => undefined);
  }
}
