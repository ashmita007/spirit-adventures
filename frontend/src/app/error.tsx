"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { AlertCircle, RefreshCw, Home } from "lucide-react";

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("App boundary caught runtime error:", error);
  }, [error]);

  return (
    <div className="min-h-[70dvh] flex items-center justify-center bg-white px-4 py-16">
      <div className="max-w-md w-full text-center space-y-6">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shadow-sm">
          <AlertCircle className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <h1 className="font-display font-black text-2xl sm:text-3xl text-brand-navy uppercase tracking-tight">
            Something Went Wrong
          </h1>
          <p className="text-slate-600 text-xs sm:text-sm leading-relaxed">
            This page didn&apos;t load. Try again, or go back to the home page.
          </p>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={() => reset()}
            className="sa-3d-btn sa-3d-primary w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-6 py-3 text-xs uppercase tracking-wide"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Try Again</span>
          </button>

          <Link
            href="/"
            className="sa-3d-btn sa-3d-light w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-6 py-3 text-xs uppercase tracking-wide"
          >
            <Home className="w-4 h-4" />
            <span>Return to Home</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
