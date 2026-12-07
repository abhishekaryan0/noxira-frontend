"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { billingApi, type PlanDto } from "@/lib/billing-api";
import { formatINR } from "@/lib/utils";
import { Check, ArrowRight } from "lucide-react";

export default function PublicPricingPage() {
  const [plans, setPlans] = useState<PlanDto[]>([]);
  const [interval, setInterval] = useState<"MONTHLY" | "ANNUAL">("MONTHLY");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    billingApi
      .listPublicPlans()
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          setPlans(res.data);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0b1120] py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="text-center space-y-3">
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Noxira Platform Plans
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
            Transparent SaaS subscription plans for omnichannel customer communication. WhatsApp Business &amp; SMS
            provider charges and optional AI/add-on packs are metered separately.
          </p>
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-[#1e2d45] p-1 bg-white dark:bg-[#161d2e]">
            {(["MONTHLY", "ANNUAL"] as const).map((i) => (
              <button
                key={i}
                type="button"
                onClick={() => setInterval(i)}
                className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  interval === i ? "bg-blue-600 text-white" : "text-slate-600 dark:text-slate-300"
                }`}
              >
                {i === "MONTHLY" ? "Monthly Billing" : "Annual Billing"}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="text-center text-sm text-slate-500 py-12">Loading plans...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {plans.map((p) => {
              const price =
                interval === "ANNUAL"
                  ? p.currentVersion?.annualPrice ?? 0
                  : p.currentVersion?.monthlyPrice ?? 0;
              return (
                <div
                  key={p.id}
                  className={`bg-white dark:bg-[#161d2e] rounded-2xl border p-6 flex flex-col justify-between ${
                    p.isFeatured
                      ? "border-blue-500 ring-2 ring-blue-500/20 shadow-lg"
                      : "border-slate-200 dark:border-[#1e2d45]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h2 className="text-lg font-bold text-slate-900 dark:text-white">{p.name}</h2>
                      {p.isFeatured && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                          POPULAR
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 min-h-[36px]">{p.description}</p>
                    <div className="mt-4">
                      <span className="text-3xl font-extrabold text-slate-900 dark:text-white">
                        {formatINR(price, false)}
                      </span>
                      <span className="text-xs text-slate-500">/{interval === "ANNUAL" ? "yr" : "mo"}</span>
                    </div>
                    <ul className="mt-5 space-y-2 text-xs text-slate-700 dark:text-slate-300 border-t border-slate-100 dark:border-[#1e2d45] pt-4">
                      {(p.currentVersion?.limits || []).slice(0, 6).map((l) => (
                        <li key={l.limitKey} className="flex items-center gap-2">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>
                            {l.limitKey}:{" "}
                            <strong>{l.isUnlimited ? "Unlimited" : l.limitValue ?? 0}</strong>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <Link
                    href="/login"
                    className="mt-6 inline-flex items-center justify-center gap-1.5 w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-colors"
                  >
                    Get Started
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
