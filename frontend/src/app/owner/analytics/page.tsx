import React from "react";
import { Metadata } from "next";
import { AnalyticsClient } from "./analytics-client";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Analytics | Spirit Adventures",
  description: "Leads and bookings per destination.",
};

// Sign-in is checked by middleware (cookie) and by the API itself (staff only).
export default function OwnerAnalyticsPage() {
  return <AnalyticsClient />;
}
