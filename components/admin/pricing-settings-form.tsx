"use client";

import { useState, useTransition } from "react";
import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { savePricingAction } from "@/app/admin/actions";
import type { PricingConfig } from "@/lib/pricing";
import { toast } from "@/stores/toast-store";
import { Card } from "./ui";

export function PricingSettingsForm({ initial }: { initial: PricingConfig }) {
  const [value, setValue] = useState(String(initial.pricePerSkin));
  const [saved, setSaved] = useState(String(initial.pricePerSkin));
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const dirty = value !== saved;
  const save = () => start(async () => {
    setError("");
    const result = await savePricingAction({ pricePerSkin: Number(value) }).catch(() => null);
    if (!result?.ok) { setError(result?.error ?? "บันทึกไม่สำเร็จ"); return; }
    setSaved(String(result.data.pricePerSkin)); setValue(String(result.data.pricePerSkin));
    toast({ title: "บันทึกราคาต่อสกินแล้ว", description: "หน้าเว็บจะใช้ราคาใหม่ทันที", variant: "success" });
  });
  return <Card className="mb-4 p-4 sm:p-5"><div className="flex flex-wrap items-end justify-between gap-4"><div><h2 className="text-sm font-semibold">ราคาสร้างป้าย</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">กำหนดราคาที่คิดเพิ่มต่อสกิน ลูกค้าจะถูกคิดตามจำนวนสกินที่เลือก</p></div><div className="flex items-end gap-2"><div className="grid gap-1.5"><Label htmlFor="price-per-skin" className="text-xs">ราคาต่อสกิน (เครดิต)</Label><Input id="price-per-skin" type="number" min="0" max="10000" step="0.01" value={value} onChange={(e) => setValue(e.target.value)} className="h-10 w-36 tabular-nums" /></div><Button onClick={save} disabled={!dirty || pending} size="sm">{pending ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />}บันทึก</Button></div></div>{error && <p role="alert" className="mt-3 text-xs text-danger">{error}</p>}</Card>;
}
