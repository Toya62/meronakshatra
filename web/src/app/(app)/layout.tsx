import React from "react";
import { cookies } from "next/headers";
import { LanguageProvider } from "@/context/LanguageContext";
import { AuthProvider } from "@/context/AuthContext";
import { ChartProvider } from "@/context/ChartContext";
import { DateModeProvider } from "@/context/DateModeContext";
import { AuthModal } from "@/components/AuthModal";
import { PricingModal } from "@/components/PricingModal";

/**
 * Providers, modals and data fetches for the main app only. `/privacy`,
 * `/terms` and `/admin` sit outside this route group, so they hydrate with
 * the global stylesheet only and make no backend requests.
 *
 * The saved language and date mode are read from cookies on the server and
 * passed in as initial values, so Nepali/BS readers do not see English/AD
 * content before hydration.
 */
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const rawLang = cookieStore.get("nakshatra_language")?.value;
  const rawDateMode = cookieStore.get("nakshatra_date_mode")?.value;
  const initialLang = rawLang === "en" || rawLang === "ne" ? rawLang : undefined;
  const initialDateMode = rawDateMode === "ad" || rawDateMode === "bs" ? rawDateMode : undefined;

  return (
    <LanguageProvider initialLang={initialLang}>
      <DateModeProvider initialDateMode={initialDateMode}>
        <AuthProvider>
          <ChartProvider>
            {children}
            <AuthModal />
            <PricingModal />
          </ChartProvider>
        </AuthProvider>
      </DateModeProvider>
    </LanguageProvider>
  );
}
