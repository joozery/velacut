"use client";

import { useEffect } from "react";
import { PosterPreview } from "@/components/editor/poster-preview";
import { DEFAULT_DECORATION, type EditorDoc } from "@/stores/editor-store";
import type { GameSlug } from "@/lib/games";

export function PosterRenderClient({ game, doc, cols }: { game: GameSlug; doc: EditorDoc; cols: number }) {
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await document.fonts.ready;
      await Promise.all(Array.from(document.querySelectorAll<HTMLImageElement>("[data-poster-root] img")).map((img) => img.decode()));
      if (!cancelled) document.documentElement.setAttribute("data-poster-ready", "true");
    })();
    return () => { cancelled = true; };
  }, []);

  const width = Math.min(3600, Math.max(1080, Math.min(cols, doc.skins.length) * 90));
  return <main data-poster-root style={{ width }}><PosterPreview game={game} skinIds={doc.skins} cols={cols} template={doc.template} decoration={{ ...DEFAULT_DECORATION, ...doc.decoration }} output={doc.output ?? "clean"} className="rounded-none shadow-none" /></main>;
}
