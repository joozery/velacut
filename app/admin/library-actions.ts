"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/server/session";
import { deleteLibraryItem, saveLibraryItem, saveSkinOrder } from "@/lib/server/catalog";
import { UserError } from "@/lib/server/poster";
import type { ActionResult } from "@/lib/account";

export async function saveLibraryAction(kind: "hero" | "skin", item: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const admin = await requireAdmin();
    const saved = await saveLibraryItem(kind, item, admin.email);
    revalidatePath("/admin/library");
    revalidatePath("/", "layout");
    revalidatePath("/generate/mlbb", "layout");
    return { ok: true, data: saved };
  } catch (error) {
    if (error instanceof UserError) return { ok: false, error: error.message };
    console.error("saveLibrary failed", error);
    return { ok: false, error: "บันทึกคลังไม่สำเร็จ กรุณาลองใหม่" };
  }
}

export async function deleteLibraryAction(kind: "hero" | "skin", id: unknown): Promise<ActionResult<null>> {
  try {
    const admin = await requireAdmin();
    await deleteLibraryItem(kind, id, admin.email);
    revalidatePath("/admin/library");
    revalidatePath("/admin/skin-order");
    revalidatePath("/", "layout");
    revalidatePath("/generate/mlbb", "layout");
    return { ok: true, data: null };
  } catch (error) {
    if (error instanceof UserError) return { ok: false, error: error.message };
    console.error("deleteLibrary failed", error);
    return { ok: false, error: "ลบรายการไม่สำเร็จ กรุณาลองใหม่" };
  }
}

export async function saveSkinOrderAction(ids: unknown): Promise<ActionResult<{ count: number }>> {
  try {
    const admin = await requireAdmin();
    const count = await saveSkinOrder(ids, admin.email);
    revalidatePath("/admin/skin-order");
    revalidatePath("/", "layout");
    revalidatePath("/generate/mlbb", "layout");
    return { ok: true, data: { count } };
  } catch (error) {
    if (error instanceof UserError) return { ok: false, error: error.message };
    console.error("saveSkinOrder failed", error);
    return { ok: false, error: "บันทึกลำดับไม่สำเร็จ กรุณาลองใหม่" };
  }
}
