import { getTopupConfig, getTopupConfigMeta } from "@/lib/server/settings";
import { getPricingConfig } from "@/lib/server/pricing";
import { PageTitle, formatDateTime } from "@/components/admin/ui";
import { TopupSettingsForm } from "@/components/admin/topup-settings-form";
import { PricingSettingsForm } from "@/components/admin/pricing-settings-form";

export const metadata = { title: "ตั้งค่าเครดิต" };

export default async function AdminSettings() {
  const [config, meta, pricing] = await Promise.all([getTopupConfig(), getTopupConfigMeta(), getPricingConfig()]);
  return (
    <>
      <PageTitle title="ตั้งค่าเครดิต" desc={meta ? `แก้ไขล่าสุด ${formatDateTime(meta.updatedAt)} โดย ${meta.updatedBy}` : "ยังใช้ค่าเริ่มต้นของระบบ — บันทึกครั้งแรกเพื่อเริ่มปรับ"} />
      <PricingSettingsForm initial={pricing} />
      <TopupSettingsForm initial={config} />
    </>
  );
}
