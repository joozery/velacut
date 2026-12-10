"use client";

import { createContext, useContext } from "react";
import { PRICE_PER_SKIN, type PricingConfig } from "@/lib/pricing";

const PricingContext = createContext<PricingConfig>({ pricePerSkin: PRICE_PER_SKIN });
export const usePricing = () => useContext(PricingContext);
export function PricingProvider({ value, children }: { value: PricingConfig; children: React.ReactNode }) {
  return <PricingContext.Provider value={value}>{children}</PricingContext.Provider>;
}
