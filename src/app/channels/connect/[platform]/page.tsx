"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ClientLayout } from "@/components/client/ClientLayout";
import { useToast } from "@/components/ui/ToastContext";
import { apiClient } from "@/lib/api-client";
import { teamApi, TeamItem } from "@/lib/team-api";
import {
  CHANNEL_PLATFORM_CONFIGS,
  CONNECTABLE_PLATFORMS,
} from "@/lib/channel-configs";
import { TelegramPersonalWizard } from "@/components/channels/TelegramPersonalWizard";
import { TelegramBotWizard } from "@/components/channels/TelegramBotWizard";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { RoutingStrategy, SocialChannelType } from "@/types";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Info,
  Loader2,
  ShieldCheck,
  Star,
} from "lucide-react";

export default function ConnectChannelPlatformPage() {
  const params = useParams<{ platform: string }>();
  const router = useRouter();
  const { toast } = useToast();

  const rawSlug = String(params?.platform || "").toLowerCase();
  const isTelegramBot = rawSlug === "telegram-bot";
  const platformEntry = CONNECTABLE_PLATFORMS.find((p) => p.routeSlug === rawSlug);
  const config = platformEntry ? CHANNEL_PLATFORM_CONFIGS[platformEntry.channelType] : null;

  const [teams, setTeams] = useState<TeamItem[]>([]);
  const [step, setStep] = useState<1 | 2>(1);
  const [accountName, setAccountName] = useState("");
  const [accountUsername, setAccountUsername] = useState("");
  const [accountIdentifier, setAccountIdentifier] = useState("");
  const [routingStrategy, setRoutingStrategy] = useState<RoutingStrategy>("MANUAL");
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>([]);
  const [defaultTeamId, setDefaultTeamId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    teamApi
      .listTeams()
      .then((res) => setTeams(Array.isArray(res) ? res : []))
      .catch(() => setTeams([]));
  }, []);

  const toggleTeam = (teamId: string) => {
    setSelectedTeamIds((prev) => {
      if (prev.includes(teamId)) {
        const next = prev.filter((id) => id !== teamId);
        if (defaultTeamId === teamId) setDefaultTeamId(next[0] ?? null);
        return next;
      }
      const next = [...prev, teamId];
      if (!defaultTeamId) setDefaultTeamId(teamId);
      return next;
    });
  };

  const handleConnectStandardChannel = async () => {
    if (!config) return;
    const finalName = accountName.trim() || config.placeholderName;
    const finalIdentifier = accountIdentifier.trim() || config.placeholderId;

    setSubmitting(true);
    try {
      await apiClient.connectChannel({
        channelType: config.slug,
        name: finalName,
        username: accountUsername.trim() || null,
        identifier: finalIdentifier,
        routingStrategy,
        teamIds: selectedTeamIds,
        defaultRoutingTeamId: defaultTeamId,
      });
      toast({
        title: "Channel Connected",
        message: `${finalName} has been connected successfully.`,
        type: "success",
      });
      router.push("/channels");
    } catch (err: any) {
      toast({
        title: "Connection Failed",
        message: err?.message || "Failed to connect channel.",
        type: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (!config) {
    return (
      <ClientLayout>
        <div className="max-w-2xl mx-auto py-8 space-y-4">
          <Link
            href="/channels"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Channels</span>
          </Link>
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              Channel platform not found
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Choose one of the supported messaging platforms to connect:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CONNECTABLE_PLATFORMS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.routeSlug}
                    href={`/channels/connect/${item.routeSlug}`}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 flex items-center gap-3 transition-colors"
                  >
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${item.brandColor}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{item.buttonLabel}</div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </ClientLayout>
    );
  }

  const IconComp = config.icon;

  return (
    <ClientLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Back Breadcrumb */}
        <div className="flex items-center justify-between">
          <Link
            href="/channels"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Connected Channels</span>
          </Link>

          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Workspace Isolated &amp; Encrypted</span>
          </div>
        </div>

        {/* Dedicated Channel Page Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-subtle overflow-hidden">
          <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-start gap-4">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${config.brandColor}`}>
              <IconComp className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                Connect {isTelegramBot ? "Telegram Bot" : config.title}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {platformEntry?.description || config.description}
              </p>
            </div>
          </div>

          {/* Telegram Type Switcher (Personal Account vs Bot) */}
          {(rawSlug === "telegram" || isTelegramBot) && (
            <div className="px-6 pt-4 pb-0 flex flex-wrap items-center gap-2">
              <Link
                href="/channels/connect/telegram"
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  rawSlug === "telegram"
                    ? "bg-sky-50 border-sky-300 text-sky-800 dark:bg-sky-950/50 dark:border-sky-800 dark:text-sky-200"
                    : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                Personal Telegram Account (MTProto)
              </Link>
              <Link
                href="/channels/connect/telegram-bot"
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                  isTelegramBot
                    ? "bg-sky-50 border-sky-300 text-sky-800 dark:bg-sky-950/50 dark:border-sky-800 dark:text-sky-200"
                    : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                Connect Telegram Bot (BotFather Token)
              </Link>
            </div>
          )}

          <div className="p-6">
            {isTelegramBot ? (
              <TelegramBotWizard
                teams={teams}
                onBack={() => router.push("/channels")}
                onConnected={(channel) => {
                  toast({
                    title: "Telegram Bot Connected",
                    message: `${channel.name} is now connected and receiving webhook updates.`,
                    type: "success",
                  });
                }}
                onDone={() => router.push("/channels")}
              />
            ) : config.slug === "telegram" ? (
              <TelegramPersonalWizard
                onBackToPlatforms={() => router.push("/channels")}
                onConnected={(channel) => {
                  toast({
                    title: "Telegram Connected",
                    message: `${channel.name} is now connected and syncing private chats.`,
                    type: "success",
                  });
                }}
                onClose={() => router.push("/channels")}
              />
            ) : (
              <div className="space-y-6">
                {/* Step Header */}
                <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 ${
                      step === 1
                        ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                        : "text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40"
                    }`}
                  >
                    <span>1. Account &amp; Team Routing</span>
                  </button>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                  <span
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                      step === 2
                        ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                        : "text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800"
                    }`}
                  >
                    2. Review &amp; Connect
                  </span>
                </div>

                {step === 1 && (
                  <div className="space-y-4">
                    <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/60 text-xs text-blue-800 dark:text-blue-300 flex items-start gap-2.5">
                      <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                      <span>{config.docsHint}</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Account Display Name
                        </label>
                        <Input
                          value={accountName}
                          onChange={(e) => setAccountName(e.target.value)}
                          placeholder={config.placeholderName}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Username / Handle (Optional)
                        </label>
                        <Input
                          value={accountUsername}
                          onChange={(e) => setAccountUsername(e.target.value)}
                          placeholder={config.placeholderUsername}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                        {config.labelId}
                      </label>
                      <Input
                        value={accountIdentifier}
                        onChange={(e) => setAccountIdentifier(e.target.value)}
                        placeholder={config.placeholderId}
                      />
                    </div>

                    {teams.length > 0 && (
                      <div className="space-y-2 pt-2">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                            Assign Teams (Optional)
                          </label>
                          <select
                            value={routingStrategy}
                            onChange={(e) => setRoutingStrategy(e.target.value as RoutingStrategy)}
                            className="text-xs px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                          >
                            <option value="MANUAL">Manual Assignment</option>
                            <option value="ROUND_ROBIN">Round Robin</option>
                            <option value="BALANCED">Balanced Load</option>
                          </select>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {teams.map((team) => {
                            const selected = selectedTeamIds.includes(team.id);
                            const isDefault = defaultTeamId === team.id;
                            return (
                              <div
                                key={team.id}
                                className={`flex items-center justify-between px-3 py-2 rounded-lg border text-xs ${
                                  selected
                                    ? "bg-blue-50/70 dark:bg-blue-950/40 border-blue-300 dark:border-blue-800"
                                    : "bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700"
                                }`}
                              >
                                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800 dark:text-slate-200">
                                  <input
                                    type="checkbox"
                                    checked={selected}
                                    onChange={() => toggleTeam(team.id)}
                                    className="rounded border-slate-300 text-blue-600"
                                  />
                                  <span>{team.name}</span>
                                </label>
                                {selected && (
                                  <button
                                    type="button"
                                    onClick={() => setDefaultTeamId(team.id)}
                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                                      isDefault
                                        ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                        : "text-slate-500 hover:text-amber-600"
                                    }`}
                                  >
                                    <Star className="w-3 h-3" />
                                    <span>{isDefault ? "Default" : "Set Default"}</span>
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                      <Link href="/channels">
                        <Button variant="outline">Cancel</Button>
                      </Link>
                      <Button onClick={() => setStep(2)} className="gap-1.5">
                        <span>Review Connection</span>
                        <ArrowRight className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-500 dark:text-slate-400">Platform</span>
                        <span className="font-bold text-slate-900 dark:text-white">{config.title}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500 dark:text-slate-400">Display Name</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {accountName.trim() || config.placeholderName}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500 dark:text-slate-400">Account Identifier</span>
                        <span className="font-mono text-slate-800 dark:text-slate-200">
                          {accountIdentifier.trim() || config.placeholderId}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500 dark:text-slate-400">Routing Strategy</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">{routingStrategy}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <Button variant="outline" onClick={() => setStep(1)} disabled={submitting}>
                        Back
                      </Button>
                      <Button
                        onClick={handleConnectStandardChannel}
                        disabled={submitting}
                        className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Connecting...</span>
                          </>
                        ) : (
                          <>
                            <Check className="w-4 h-4" />
                            <span>Connect {config.shortTitle}</span>
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </ClientLayout>
  );
}
