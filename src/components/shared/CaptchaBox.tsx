"use client";

import React from "react";
import { RotateCw, ShieldCheck, AlertCircle } from "lucide-react";

interface CaptchaBoxProps {
  captchaId: string;
  captchaImage: string;
  value: string;
  onChange: (val: string) => void;
  onRefresh: () => void;
  isLoading?: boolean;
  isDark?: boolean;
  error?: string;
  disabled?: boolean;
  layout?: "stacked" | "inline";
}

export function CaptchaBox({
  captchaId,
  captchaImage,
  value,
  onChange,
  onRefresh,
  isLoading = false,
  isDark = false,
  error,
  disabled = false,
  layout = "stacked",
}: CaptchaBoxProps) {
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Strip spaces immediately as required
    const cleaned = e.target.value.replace(/\s+/g, "");
    onChange(cleaned);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label
          className={`block text-xs font-semibold ${
            isDark ? "text-slate-300" : "text-slate-700"
          }`}
        >
          Security Verification (CAPTCHA)
        </label>
        <span
          className={`text-[10px] font-medium ${
            isDark ? "text-slate-400" : "text-slate-500"
          }`}
        >
          Case-insensitive · No spaces
        </span>
      </div>

      {layout === "inline" ? (
        <div className="flex flex-col sm:flex-row sm:items-stretch gap-2.5">
          {/* Row 1 on mobile / Left 34% + 10% on desktop */}
          <div className="flex items-stretch gap-2 sm:w-[44%] shrink-0">
            {/* Captcha Image (~34% of total) */}
            <div
              className={`relative flex-1 flex items-center justify-center h-[60px] px-1.5 rounded-[10px] border overflow-hidden select-none ${
                isDark
                  ? "bg-slate-950/60 border-slate-800"
                  : "bg-[#F8FAFC] border-[#E2E8F0]"
              }`}
            >
              {captchaImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={captchaImage}
                  alt="Security CAPTCHA verification code"
                  className="w-full h-full object-contain rounded select-none pointer-events-none"
                  draggable={false}
                />
              ) : (
                <div
                  className={`text-[11px] flex items-center gap-1.5 ${
                    isDark ? "text-slate-500" : "text-slate-400"
                  }`}
                >
                  <RotateCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Loading...</span>
                </div>
              )}

              {isLoading && (
                <div className="absolute inset-0 bg-slate-900/15 backdrop-blur-[1px] flex items-center justify-center rounded">
                  <RotateCw className="w-4 h-4 text-[#2563EB] animate-spin" />
                </div>
              )}
            </div>

            {/* Refresh Button (~10% of total) */}
            <button
              type="button"
              onClick={onRefresh}
              disabled={disabled || isLoading}
              title="Generate a new CAPTCHA challenge"
              className={`w-[54px] h-[60px] rounded-[10px] border transition-all flex flex-col items-center justify-center gap-0.5 shrink-0 ${
                isDark
                  ? "bg-slate-900 border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-50"
                  : "bg-white border-[#E2E8F0] text-[#64748B] hover:text-[#111827] hover:bg-slate-50 hover:border-slate-300 disabled:opacity-50"
              }`}
              aria-label="Refresh CAPTCHA"
            >
              <RotateCw className={`w-4 h-4 ${isLoading ? "animate-spin text-[#2563EB]" : ""}`} />
              <span className="text-[10px] font-semibold">New</span>
            </button>
          </div>

          {/* Right ~56% on desktop: CAPTCHA Input */}
          <div className="relative flex-1 min-w-0">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
              <ShieldCheck className={`w-4 h-4 ${isDark ? "text-slate-500" : "text-[#64748B]"}`} />
            </div>
            <input
              type="text"
              value={value}
              onChange={handleInputChange}
              placeholder="Enter the 6 characters shown above"
              maxLength={8}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="characters"
              spellCheck="false"
              disabled={disabled}
              className={`w-full h-[60px] pl-10 pr-3.5 rounded-[10px] border text-sm font-mono tracking-widest uppercase transition-colors focus:outline-none focus:ring-2 ${
                isDark
                  ? "bg-slate-950/80 border-slate-700 text-white placeholder:text-slate-500 placeholder:normal-case placeholder:font-sans placeholder:tracking-normal focus:border-blue-500 focus:ring-blue-500/20"
                  : "bg-white border-[#E2E8F0] text-[#111827] placeholder:text-slate-400 placeholder:normal-case placeholder:font-sans placeholder:tracking-normal placeholder:text-xs focus:border-[#2563EB] focus:ring-[#2563EB]/15"
              } ${error ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500/20" : ""}`}
            />
          </div>
        </div>
      ) : (
        <>
          {/* Stacked Layout (default) */}
          <div
            className={`flex items-center justify-between gap-2 p-1.5 rounded-xl border ${
              isDark
                ? "bg-slate-950/60 border-slate-800"
                : "bg-slate-50/80 border-slate-200"
            }`}
          >
            <div className="relative flex-1 flex items-center justify-center min-h-[54px] rounded-lg overflow-hidden bg-slate-900/5 select-none">
              {captchaImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={captchaImage}
                  alt="Security CAPTCHA verification code"
                  className="w-full h-auto max-h-[54px] object-contain rounded select-none pointer-events-none"
                  draggable={false}
                />
              ) : (
                <div
                  className={`text-xs flex items-center gap-1.5 ${
                    isDark ? "text-slate-500" : "text-slate-400"
                  }`}
                >
                  <RotateCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Generating security challenge...</span>
                </div>
              )}

              {isLoading && (
                <div className="absolute inset-0 bg-slate-900/20 backdrop-blur-[1px] flex items-center justify-center rounded">
                  <RotateCw className="w-4 h-4 text-blue-500 animate-spin" />
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onRefresh}
              disabled={disabled || isLoading}
              title="Generate a new CAPTCHA challenge"
              className={`h-11 px-3 rounded-lg border transition-all flex flex-col items-center justify-center gap-0.5 shrink-0 ${
                isDark
                  ? "bg-slate-900 border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 hover:border-slate-600 disabled:opacity-50"
                  : "bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-100 hover:border-slate-300 disabled:opacity-50"
              }`}
              aria-label="Refresh CAPTCHA"
            >
              <RotateCw className={`w-4 h-4 ${isLoading ? "animate-spin text-blue-500" : ""}`} />
              <span className="text-[9px] font-semibold">New</span>
            </button>
          </div>

          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <ShieldCheck className={`w-4 h-4 ${isDark ? "text-slate-500" : "text-slate-400"}`} />
            </div>
            <input
              type="text"
              value={value}
              onChange={handleInputChange}
              placeholder="Enter the 6 characters shown above"
              maxLength={8}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="characters"
              spellCheck="false"
              disabled={disabled}
              className={`w-full h-11 pl-9 pr-3 rounded-[10px] border text-sm font-mono tracking-widest uppercase transition-colors focus:outline-none focus:ring-2 ${
                isDark
                  ? "bg-slate-950/80 border-slate-700 text-white placeholder:text-slate-500 placeholder:normal-case placeholder:font-sans placeholder:tracking-normal focus:border-blue-500 focus:ring-blue-500/20"
                  : "bg-white border-slate-200 text-[#111827] placeholder:text-slate-400 placeholder:normal-case placeholder:font-sans placeholder:tracking-normal focus:border-[#2563EB] focus:ring-[#2563EB]/15"
              } ${error ? "border-rose-500 focus:border-rose-500 focus:ring-rose-500/20" : ""}`}
            />
          </div>
        </>
      )}

      {error && (
        <div className="flex items-center gap-1.5 text-xs text-rose-600 font-medium pt-0.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
