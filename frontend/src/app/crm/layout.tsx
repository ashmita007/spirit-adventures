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
      <div className="min-h-dvh bg-[#f8fafc] text-slate-900 antialiased -mb-16 md:mb-0">
        {children}
      </div>
    </AuthProvider>
  );
}
