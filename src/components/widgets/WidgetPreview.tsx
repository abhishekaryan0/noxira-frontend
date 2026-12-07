"use client";

import React, { useState } from "react";
import {
  Headset,
  MessageCircle,
  MessageSquare,
  Monitor,
  Paperclip,
  Send,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import type { WidgetConfig } from "@/lib/widgets-api";
import { cn } from "@/lib/utils";

interface WidgetPreviewProps {
  config: WidgetConfig;
}

export function WidgetPreview({ config }: WidgetPreviewProps) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [previewState, setPreviewState] = useState<"online" | "offline">("online");
  const [viewMode, setViewMode] = useState<"prechat" | "chat">("prechat");
  const [isOpen, setIsOpen] = useState(true);

  const { general, appearance, preChat, offline, behavior } = config;
  const isOffline = previewState === "offline";
  const showPreChat = viewMode === "prechat" && preChat.enabled;

  const LauncherIcon =
    appearance.launcherIcon === "headset"
      ? Headset
      : appearance.launcherIcon === "sparkles"
        ? Sparkles
        : appearance.launcherIcon === "message"
          ? MessageCircle
          : MessageSquare;

  const launcherDim =
    appearance.launcherSize === "lg"
      ? "w-14 h-14"
      : appearance.launcherSize === "sm"
        ? "w-11 h-11"
        : "w-12 h-12";

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-subtle overflow-hidden flex flex-col">
      {/* Preview Toolbar */}
      <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-900 dark:text-white">Live Preview</span>
          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/60">
            Instant Sync
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Device Switch */}
          <div className="inline-flex p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setDevice("desktop")}
              className={cn(
                "px-2 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1 transition-colors",
                device === "desktop"
                  ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400",
              )}
            >
              <Monitor className="w-3 h-3" />
              <span>Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => setDevice("mobile")}
              className={cn(
                "px-2 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1 transition-colors",
                device === "mobile"
                  ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400",
              )}
            >
              <Smartphone className="w-3 h-3" />
              <span>Mobile</span>
            </button>
          </div>

          {/* Online/Offline Switch */}
          <div className="inline-flex p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setPreviewState("online")}
              className={cn(
                "px-2 py-1 rounded-md text-[11px] font-medium transition-colors",
                previewState === "online"
                  ? "bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-400 shadow-sm"
                  : "text-slate-600 dark:text-slate-400",
              )}
            >
              Online
            </button>
            <button
              type="button"
              onClick={() => setPreviewState("offline")}
              className={cn(
                "px-2 py-1 rounded-md text-[11px] font-medium transition-colors",
                previewState === "offline"
                  ? "bg-white dark:bg-slate-700 text-amber-700 dark:text-amber-400 shadow-sm"
                  : "text-slate-600 dark:text-slate-400",
              )}
            >
              Offline
            </button>
          </div>

          {/* Prechat vs Chat */}
          {preChat.enabled && (
            <div className="inline-flex p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setViewMode("prechat")}
                className={cn(
                  "px-2 py-1 rounded-md text-[11px] font-medium transition-colors",
                  viewMode === "prechat"
                    ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-400",
                )}
              >
                Pre-chat
              </button>
              <button
                type="button"
                onClick={() => setViewMode("chat")}
                className={cn(
                  "px-2 py-1 rounded-md text-[11px] font-medium transition-colors",
                  viewMode === "chat"
                    ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-400",
                )}
              >
                Messages
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Simulated Website Canvas */}
      <div className="relative bg-slate-100 dark:bg-slate-950 p-5 min-h-[600px] flex flex-col justify-end overflow-hidden">
        {/* Subtle browser frame */}
        <div className="absolute inset-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-900/40 pointer-events-none">
          <div className="h-8 border-b border-slate-200/80 dark:border-slate-800 px-3 flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-700" />
            <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-700" />
            <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-700" />
            <span className="ml-2 text-[10px] text-slate-400 dark:text-slate-500 font-mono">
              https://yourwebsite.com
            </span>
          </div>
          <div className="p-6 space-y-3 opacity-35">
            <div className="h-5 w-48 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-3 w-80 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-3 w-64 rounded bg-slate-200 dark:bg-slate-800" />
          </div>
        </div>

        {/* Positioned Widget Container */}
        <div
          className={cn(
            "relative z-10 flex flex-col gap-3",
            appearance.launcherPosition === "bottom-left" ? "items-start" : "items-end",
          )}
        >
          {isOpen && (
            <div
              style={{
                width: device === "mobile" ? "305px" : `${Math.min(appearance.desktopWidth, 380)}px`,
                borderRadius: `${appearance.borderRadius}px`,
              }}
              className="bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-w-full"
            >
              {/* Widget Header */}
              <div
                style={{ backgroundColor: appearance.headerBgColor }}
                className="px-4 py-3.5 text-white flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {appearance.showTeamAvatar && (
                    <div
                      style={{ backgroundColor: appearance.primaryColor }}
                      className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 border border-white/20"
                    >
                      {general.visitorTitle.slice(0, 1).toUpperCase() || "S"}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">{general.visitorTitle}</div>
                    <div className="text-[11px] text-white/80 flex items-center gap-1.5 truncate">
                      {behavior.showOnlineIndicator && (
                        <span
                          className={cn(
                            "w-2 h-2 rounded-full shrink-0",
                            isOffline ? "bg-amber-400" : "bg-emerald-400",
                          )}
                        />
                      )}
                      <span className="truncate">
                        {isOffline ? "Away • Leave a message" : general.subtitle || "Online"}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-white shrink-0"
                  aria-label="Minimize preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Widget Body */}
              <div className="p-3.5 bg-slate-50 space-y-3 h-[340px] overflow-y-auto text-xs">
                <div className="bg-white border border-slate-200 rounded-xl p-3 text-slate-700 leading-relaxed">
                  {general.welcomeMessage}
                </div>

                {isOffline && (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5 text-amber-900 text-[11px]">
                    {offline.message}
                  </div>
                )}

                {showPreChat ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5">
                    <div className="text-[11px] font-bold text-slate-800">
                      Introduce yourself
                    </div>
                    {preChat.nameMode !== "hidden" && (
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                          Name {preChat.nameMode === "required" && <span className="text-rose-500">*</span>}
                        </label>
                        <input
                          readOnly
                          placeholder="Your full name"
                          className="w-full h-8 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-700"
                        />
                      </div>
                    )}
                    {preChat.emailMode !== "hidden" && (
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                          Email {preChat.emailMode === "required" && <span className="text-rose-500">*</span>}
                        </label>
                        <input
                          readOnly
                          placeholder="you@company.com"
                          className="w-full h-8 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-700"
                        />
                      </div>
                    )}
                    {preChat.phoneMode !== "hidden" && (
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                          Phone {preChat.phoneMode === "required" && <span className="text-rose-500">*</span>}
                        </label>
                        <input
                          readOnly
                          placeholder="+91 98100 11223"
                          className="w-full h-8 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-700"
                        />
                      </div>
                    )}
                    {(preChat.customFields || [])
                      .filter((f) => f.mode !== "hidden")
                      .map((f) => (
                        <div key={f.key}>
                          <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                            {f.label} {f.mode === "required" && <span className="text-rose-500">*</span>}
                          </label>
                          <input
                            readOnly
                            placeholder={f.label}
                            className="w-full h-8 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-700"
                          />
                        </div>
                      ))}
                    <button
                      type="button"
                      onClick={() => setViewMode("chat")}
                      style={{ backgroundColor: appearance.primaryColor }}
                      className="w-full h-8 rounded-lg text-white font-semibold text-xs"
                    >
                      Start Conversation
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {/* Agent bubble */}
                    <div className="flex flex-col items-start max-w-[82%]">
                      <div
                        style={{
                          backgroundColor: appearance.agentBubbleColor,
                          color: appearance.textColor,
                        }}
                        className="px-3 py-2 rounded-2xl rounded-bl-sm border border-slate-200 text-xs"
                      >
                        Hello! Let us know what you need help with today.
                      </div>
                      <span className="text-[10px] text-slate-400 mt-0.5">05:28 PM</span>
                    </div>
                    {/* Visitor bubble */}
                    <div className="flex flex-col items-end max-w-[82%] ml-auto">
                      <div
                        style={{ backgroundColor: appearance.visitorBubbleColor }}
                        className="px-3 py-2 rounded-2xl rounded-br-sm text-white text-xs"
                      >
                        Hi, I have a question about enterprise pricing.
                      </div>
                      <span className="text-[10px] text-slate-400 mt-0.5">05:29 PM</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Composer */}
              {!showPreChat && (
                <div className="px-3 py-2.5 bg-white border-t border-slate-200 flex items-center gap-2">
                  {behavior.allowAttachments && (
                    <span className="text-slate-400 p-1">
                      <Paperclip className="w-4 h-4" />
                    </span>
                  )}
                  <input
                    readOnly
                    placeholder="Write a message..."
                    className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 text-xs text-slate-700 bg-slate-50"
                  />
                  <button
                    type="button"
                    style={{ backgroundColor: appearance.primaryColor }}
                    className="h-8 px-2.5 rounded-lg text-white inline-flex items-center justify-center"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {appearance.showPoweredBy && (
                <div className="bg-white text-center text-[10px] text-slate-400 py-1.5 border-t border-slate-100">
                  Powered by Noxira
                </div>
              )}
            </div>
          )}

          {/* Floating Launcher */}
          <button
            type="button"
            onClick={() => setIsOpen((p) => !p)}
            style={{ backgroundColor: appearance.launcherBgColor }}
            className={cn(
              launcherDim,
              "rounded-full text-white shadow-xl flex items-center justify-center relative transition-transform hover:scale-105",
            )}
            aria-label="Toggle widget preview"
          >
            <LauncherIcon className="w-5 h-5" />
            {!isOpen && appearance.showUnreadBadge && (
              <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                1
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
