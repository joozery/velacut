"use client";

import { savePoster } from "./poster-download";
import type { EditorDoc } from "@/stores/editor-store";
import type { GameSlug } from "./games";

export async function renderPosterOnServer(game: GameSlug, doc: EditorDoc, cols: number) {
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
  return response.blob();
}

export { savePoster };
