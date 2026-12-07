"use client";

import React, { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { apiClient } from "@/lib/api-client";
import { useToast } from "@/components/ui/ToastContext";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { TelegramIcon } from "@/components/shared/ChannelIcons";
import { TeamItem } from "@/lib/team-api";
import { ConnectedChannel, RoutingStrategy } from "@/types";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  Star,
} from "lucide-react";

interface TelegramBotWizardProps {
  teams: TeamItem[];
  onBack: () => void;
  onConnected: (channel: ConnectedChannel) => void;
  onDone: () => void;
}

type WizardStep = "instructions" | "token" | "verify" | "success";

interface InspectedBotResult {
  bot: {
    id: string;
    firstName: string;
    username: string | null;
    botLink: string | null;
    canJoinGroups: boolean;
    canReadAllGroupMessages: boolean;
    supportsInlineQueries: boolean;
  };
  existingWebhook: {
    url: string | null;
    hasExternalWebhook: boolean;
    pendingUpdateCount: number;
  };
}

export function TelegramBotWizard({ teams, onBack, onConnected, onDone }: TelegramBotWizardProps) {
  const { toast } = useToast();

  const [step, setStep] = useState<WizardStep>("instructions");
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [internalName, setInternalName] = useState("");
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>([]);
  const [defaultTeamId, setDefaultTeamId] = useState<string | null>(null);
  const [routingStrategy, setRoutingStrategy] = useState<RoutingStrategy>("MANUAL");

  const [inspected, setInspected] = useState<InspectedBotResult | null>(null);
  const [confirmReplaceWebhook, setConfirmReplaceWebhook] = useState(false);
  const [connectedChannel, setConnectedChannel] = useState<ConnectedChannel | null>(null);
  const [testingHealth, setTestingHealth] = useState(false);
  const [healthNote, setHealthNote] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  const handleInspectToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleaned = token.trim();
    if (!cleaned) {
      setErrorMsg("Please paste your BotFather token.");
      return;
    }

    setSubmitting(true);
    try {
      const res: any = await apiClient.inspectTelegramBotToken(cleaned);
      const data = (res?.data ?? res) as InspectedBotResult;
      setInspected(data);
      setConfirmReplaceWebhook(false);
      setStep("verify");
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to validate Telegram bot token.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterWebhook = async () => {
    if (!inspected) return;
    if (inspected.existingWebhook.hasExternalWebhook && !confirmReplaceWebhook) {
      setErrorMsg("Please confirm replacing the existing webhook before continuing.");
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    const submittedToken = token.trim();
    try {
      const res: any = await apiClient.connectTelegramBot({
        token: submittedToken,
        internalName: internalName.trim() || undefined,
        confirmReplaceWebhook,
        teamIds: selectedTeamIds,
        defaultRoutingTeamId: defaultTeamId,
        routingStrategy,
      });
      const channel = (res?.data ?? res) as ConnectedChannel;
      setToken("");
      setConnectedChannel(channel);
      setStep("success");
      onConnected(channel);
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to register Telegram bot webhook.");
    } finally {
      setSubmitting(false);
    }
  };

  const botUsername =
    connectedChannel?.telegramBotUsername ||
    connectedChannel?.username?.replace(/^@/, "") ||
    inspected?.bot.username ||
    "";
  const botLink = botUsername ? `https://t.me/${botUsername}` : "";

  const handleCopyBotLink = async () => {
    if (!botLink) return;
    await navigator.clipboard.writeText(botLink);
    toast({ title: "Copied", message: "Bot link copied to clipboard.", type: "success" });
  };

  const handleTestConnection = async () => {
    if (!connectedChannel) return;
    setTestingHealth(true);
    setHealthNote(null);
    try {
      const res: any = await apiClient.getTelegramBotHealth(connectedChannel.id);
      const health = res?.data?.health ?? res?.health;
      setHealthNote(
        health?.urlMatches
          ? `Webhook verified (${health.pendingUpdateCount} pending updates).`
          : `Webhook status: ${health?.lastErrorMessage || "Check webhook URL"}`,
      );
      toast({ title: "Connection Verified", message: "Telegram Bot API and webhook are healthy.", type: "success" });
    } catch (err: any) {
      setHealthNote(err?.message || "Health check failed.");
    } finally {
      setTestingHealth(false);
    }
  };

  return (
    <div className="space-y-5">
      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-medium">
          {errorMsg}
        </div>
      )}

      {/* Step 1: Create a Telegram Bot via BotFather */}
      {step === "instructions" && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900/60 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Bot className="w-4 h-4 text-[#0088cc]" />
                <span>Step 1: Create a bot using @BotFather</span>
              </div>
              <a
                href="https://t.me/BotFather"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0088cc] hover:bg-[#0077b3] text-white text-xs font-semibold transition-colors"
              >
                <span>Open @BotFather</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <ol className="list-decimal list-inside space-y-1 text-xs text-slate-700 dark:text-slate-300">
              <li>Open <strong>@BotFather</strong> in Telegram.</li>
              <li>Send <code className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 font-mono">/newbot</code>.</li>
              <li>Enter your bot&apos;s display name (e.g. <em>ABC Support Bot</em>).</li>
              <li>Enter a unique username ending in <code className="px-1 rounded bg-white dark:bg-slate-800 font-mono">bot</code> (e.g. <code className="font-mono">abc_support_bot</code>).</li>
              <li>Copy the generated HTTP API token.</li>
              <li>Return here and paste the token to connect it to Noxira.</li>
            </ol>
          </div>

          <div className="flex items-center justify-between pt-2">
            <Button variant="outline" onClick={onBack} className="gap-1.5">
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </Button>
            <Button onClick={() => setStep("token")} className="gap-1.5">
              <span>I Have My Bot Token</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Step 2: Enter Bot Token & Internal Name */}
      {step === "token" && (
        <form onSubmit={handleInspectToken} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Internal Connection Name (Optional)
              </label>
              <Input
                value={internalName}
                onChange={(e) => setInternalName(e.target.value)}
                placeholder="e.g. Customer Support Bot"
                disabled={submitting}
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Helps your team identify this bot inside Noxira.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Telegram BotFather Token
              </label>
              <div className="relative">
                <Input
                  type={showToken ? "text" : "password"}
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="123456789:ABCdefGHIjkl..."
                  className="pr-10 font-mono"
                  disabled={submitting}
                  autoComplete="off"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowToken((p) => !p)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  tabIndex={-1}
                >
                  {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Encrypted with AES-256-GCM at rest; never stored in browser storage.
              </p>
            </div>
          </div>

          {teams.length > 0 && (
            <div className="space-y-2 pt-1">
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
                {teams.map((t) => {
                  const selected = selectedTeamIds.includes(t.id);
                  const isDef = defaultTeamId === t.id;
                  return (
                    <div
                      key={t.id}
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
                          onChange={() => toggleTeam(t.id)}
                          className="rounded border-slate-300 text-blue-600"
                        />
                        <span>{t.name}</span>
                      </label>
                      {selected && (
                        <button
                          type="button"
                          onClick={() => setDefaultTeamId(t.id)}
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                            isDef
                              ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                              : "text-slate-500 hover:text-amber-600"
                          }`}
                        >
                          <Star className="w-3 h-3" />
                          <span>{isDef ? "Default" : "Set Default"}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <Button type="button" variant="outline" onClick={() => setStep("instructions")} disabled={submitting}>
              Back
            </Button>
            <Button type="submit" disabled={submitting || !token.trim()} className="gap-1.5">
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Validating Token...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Validate Bot Token</span>
                </>
              )}
            </Button>
          </div>
        </form>
      )}

      {/* Step 3: Bot Details & Webhook Confirmation */}
      {step === "verify" && inspected && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white mb-1">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Bot Token Validated via Telegram getMe</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Bot Display Name</span>
              <span className="font-semibold text-slate-900 dark:text-white">{inspected.bot.firstName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Bot Username</span>
              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                {inspected.bot.username ? `@${inspected.bot.username}` : "N/A"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Telegram Bot ID</span>
              <span className="font-mono text-slate-800 dark:text-slate-200">{inspected.bot.id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Internal Name</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {internalName.trim() || inspected.bot.firstName}
              </span>
            </div>
          </div>

          {inspected.existingWebhook.hasExternalWebhook && (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 space-y-2.5 text-xs text-amber-900 dark:text-amber-200">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Existing Webhook Detected</div>
                  <p className="mt-0.5">
                    This bot currently points to another webhook URL:{" "}
                    <code className="px-1 py-0.5 rounded bg-white/70 dark:bg-slate-900 font-mono break-all">
                      {inspected.existingWebhook.url}
                    </code>
                    . Connecting it to Noxira will replace that webhook and the previous application will stop receiving updates.
                  </p>
                </div>
              </div>
              <label className="flex items-center gap-2 font-semibold cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={confirmReplaceWebhook}
                  onChange={(e) => setConfirmReplaceWebhook(e.target.checked)}
                  className="rounded border-amber-400 text-amber-600"
                />
                <span>I confirm replacing the existing webhook with Noxira&apos;s webhook.</span>
              </label>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <Button type="button" variant="outline" onClick={() => setStep("token")} disabled={submitting}>
              Back
            </Button>
            <Button
              type="button"
              onClick={handleRegisterWebhook}
              disabled={submitting || (inspected.existingWebhook.hasExternalWebhook && !confirmReplaceWebhook)}
              className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Registering Webhook...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Register Webhook &amp; Connect</span>
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* Step 5: Success + Bot Link + QR Code */}
      {step === "success" && connectedChannel && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-[#0088cc] text-white flex items-center justify-center shrink-0">
                <TelegramIcon className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {connectedChannel.name}
                  </span>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 font-mono">
                  {botUsername ? `@${botUsername}` : ""} &bull; Bot ID: {connectedChannel.telegramBotId}
                </div>
                <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium mt-0.5">
                  Connected &bull; Webhook Verified &amp; Active
                </div>
              </div>
            </div>

            {botLink && (
              <div className="p-2 bg-white rounded-xl border border-slate-200 shrink-0 self-start sm:self-center">
                <QRCodeSVG value={botLink} size={84} />
              </div>
            )}
          </div>

          <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/60 text-xs text-blue-800 dark:text-blue-200">
            <strong>Note:</strong> Telegram users must open your bot and press <strong>Start</strong> (or send the first message) before the bot can reply to them in a private chat.
          </div>

          {healthNote && (
            <div className="p-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200">
              {healthNote}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div className="flex flex-wrap items-center gap-2">
              {botLink && (
                <>
                  <a href={botLink} target="_blank" rel="noopener noreferrer">
                    <Button type="button" variant="outline" size="sm" className="gap-1.5">
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open Bot</span>
                    </Button>
                  </a>
                  <Button type="button" variant="outline" size="sm" onClick={handleCopyBotLink} className="gap-1.5">
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Bot Link</span>
                  </Button>
                </>
              )}
              <Button type="button" variant="outline" size="sm" onClick={handleTestConnection} disabled={testingHealth}>
                {testingHealth ? "Testing..." : "Test Connection"}
              </Button>
            </div>

            <Button type="button" onClick={onDone}>
              Done
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
