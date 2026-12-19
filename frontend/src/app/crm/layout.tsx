import type { Metadata } from "next";
import { AuthProvider } from "@/components/crm/auth-context";
import "./crm.css";

export const metadata: Metadata = {
  title: "Sales CRM | Spirit Adventures",
  robots: { index: false, follow: false },
};

/** Built-in sales CRM. Same login as the owner portal; Django checks role on every call. */
export default function CrmLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <div className="sa-workspace min-h-dvh bg-[#fcfcfc] text-[#333333] antialiased -mb-16 md:mb-0">
        {children}
      </div>
    </AuthProvider>
  );
}
