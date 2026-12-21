import { toBlob } from "html-to-image";

let fontCSS: Promise<string> | null = null;
const EXPORT_TIMEOUT_MS = 30_000;

function isIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

async function withTimeout<T>(task: Promise<T>, message: string, ms = EXPORT_TIMEOUT_MS) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      task,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const toDataUrl = async (url: string) => {
  const blob = await (await fetch(url)).blob();
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
};

/**
 * ฟอนต์ของเว็บเราเองสำหรับฝังลงภาพ — อ่านเฉพาะ stylesheet ที่มาจากโดเมนเดียวกัน
 * (html-to-image ปกติจะไล่อ่านทุก stylesheet รวมของ browser extension ซึ่ง browser ไม่อนุญาต → SecurityError ใน console)
 */
function getFontEmbedCSS() {
  fontCSS ??= (async () => {
    const rules: CSSFontFaceRule[] = [];
    for (const sheet of Array.from(document.styleSheets)) {
      if (sheet.href && new URL(sheet.href, location.href).origin !== location.origin) continue;
      let list: CSSRuleList;
      try { list = sheet.cssRules; } catch { continue; }
      // ข้ามฟอนต์ของ Next dev overlay (__nextjs-*) ที่ไม่ได้ใช้บนป้าย
      for (const rule of Array.from(list)) if (rule instanceof CSSFontFaceRule && !rule.style.getPropertyValue("font-family").includes("__nextjs")) rules.push(rule);
    }
    const parts = await Promise.all(rules.map(async (rule) => {
      const base = rule.parentStyleSheet?.href ?? location.href;
      let css = rule.cssText;
      const urls = Array.from(new Set(Array.from(css.matchAll(/url\(["']?([^"')]+)["']?\)/g), (m) => m[1]).filter((u) => !u.startsWith("data:"))));
      for (const u of urls) {
        try { css = css.split(u).join(await toDataUrl(new URL(u, base).href)); } catch { return ""; }
      }
      return css;
    }));
    return parts.filter(Boolean).join("\n");
  })().catch((error) => { fontCSS = null; throw error; });
  return fontCSS;
}

/** ความกว้างภาพที่ส่งออก: 1080px ขั้นต่ำ — คอลัมน์เยอะขึ้นให้กว้างขึ้นตาม (≥90px ต่อสกิน, สูงสุด 3600px) เพื่อไม่ให้สกินเล็กจนอ่านไม่ออก */
export const exportWidth = (cols: number, skinCount: number) => Math.min(3600, Math.max(1080, Math.min(cols, Math.max(1, skinCount)) * 90));

export async function renderPoster(node: HTMLElement, watermark: boolean): Promise<Blob> {
  if (node.querySelector("[data-image-error]")) throw new Error("โหลดภาพสกินไม่สำเร็จ กรุณาลองใหม่");
  await withTimeout(document.fonts.ready, "Font loading timed out. Please try again.");
  await Promise.all(Array.from(node.querySelectorAll("img")).map(async (img) => {
    await withTimeout(img.decode(), "Image loading timed out. Please try again.");
    if (!img.naturalWidth) throw new Error("โหลดภาพสกินไม่สำเร็จ กรุณาลองใหม่");
  }));
  // ข้อความ/ตรา/แบนเนอร์คมขึ้นเมื่อ render 2 เท่า — ลดลงถ้าภาพรวมใหญ่เกินที่ browser (โดยเฉพาะ Safari ~16 ล้านพิกเซล) รับได้
  const pixelRatio = isIOS() ? 1 : Math.min(2, Math.max(1, Math.sqrt(16_000_000 / Math.max(1, node.offsetWidth * node.offsetHeight))));
  const blob = await withTimeout(toBlob(node, {
    pixelRatio,
    fontEmbedCSS: await getFontEmbedCSS(),
    backgroundColor: "#09090b",
    filter: (element) => !(element instanceof HTMLElement && element.hasAttribute("data-export-watermark") && !watermark),
  }), "PNG generation timed out on this browser. Please try again.");
  if (!blob) throw new Error("สร้างภาพไม่สำเร็จ กรุณาลองใหม่");
  return blob;
}

export function savePoster(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
