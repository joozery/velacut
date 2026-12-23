"use client";

import { savePoster } from "./poster-download";
import type { EditorDoc } from "@/stores/editor-store";
import type { GameSlug } from "./games";

/**
 * server ไม่ได้ส่งความคืบหน้าระหว่างสร้างภาพ — ช่วงนั้นจึงเป็นค่าประมาณจากจำนวนสกิน (ค้างไม่เกิน 95%)
 * พอเริ่มรับไฟล์แล้วคิดจากจำนวนไบต์จริง และถึง 100% เมื่อได้ไฟล์ครบ
 */
export async function renderPosterOnServer(game: GameSlug, doc: EditorDoc, cols: number, onProgress?: (percent: number) => void) {
  const started = Date.now();
  const expected = (3 + doc.skins.length * 1.6) * 1000;
  let percent = 0;
  const report = (value: number) => {
    percent = Math.max(percent, Math.min(100, Math.floor(value)));
    onProgress?.(percent);
  };
  report(0);
  const timer = setInterval(() => {
    const t = (Date.now() - started) / expected;
    report(t < 1 ? t * 85 : 95 - 10 / t);
  }, 250);
  try {
    const response = await requestPoster(game, doc, cols);
    clearInterval(timer);
    const blob = await readWithProgress(response, percent, report);
    report(100);
    return blob;
  } finally {
    clearInterval(timer);
  }
}

async function readWithProgress(response: Response, from: number, report: (percent: number) => void) {
  const total = Number(response.headers.get("X-Poster-Size"));
  if (!total || !response.body) return response.blob();
  const reader = response.body.getReader();
  const chunks: BlobPart[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    report(from + (100 - from) * Math.min(1, received / total));
  }
  return new Blob(chunks, { type: "image/png" });
}

async function requestPoster(game: GameSlug, doc: EditorDoc, cols: number) {
  const response = await fetch("/api/poster/render", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ game, doc, cols }),
  });
  if (!response.ok) {
    let message = "สร้างไฟล์ PNG ไม่สำเร็จ กรุณาลองใหม่";
    try {
      const data = await response.json() as { error?: string };
      if (data.error) message = data.error;
    } catch { /* use the fallback message */ }
    throw new Error(message);
  }
  return response;
}

export { savePoster };
