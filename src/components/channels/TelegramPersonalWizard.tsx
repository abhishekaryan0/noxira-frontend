"use client";

import React, { useState } from "react";
import { apiClient } from "@/lib/api-client";
import { useToast } from "@/components/ui/ToastContext";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { TelegramIcon } from "@/components/shared/ChannelIcons";
import { ConnectedChannel } from "@/types";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Loader2,
  Lock,
  Phone,
  ShieldCheck,
  UserCheck,
} from "lucide-react";

interface TelegramPersonalWizardProps {
  onBackToPlatforms: () => void;
  onConnected: (channel: ConnectedChannel) => void;
  onClose: () => void;
}

type WizardPhase = "type" | "phone" | "code" | "password" | "success";

const COUNTRY_CODES = [
  { code: "+91", label: "India (+91)" },
  { code: "+1", label: "USA / Canada (+1)" },
  { code: "+44", label: "United Kingdom (+44)" },
  { code: "+971", label: "UAE (+971)" },
  { code: "+65", label: "Singapore (+65)" },
  { code: "+61", label: "Australia (+61)" },
  { code: "+49", label: "Germany (+49)" },
  { code: "+33", label: "France (+33)" },
  { code: "+62", label: "Indonesia (+62)" },
  { code: "+60", label: "Malaysia (+60)" },
];

export function TelegramPersonalWizard({
  onBackToPlatforms,
  onConnected,
  onClose,
}: TelegramPersonalWizardProps) {
  const { toast } = useToast();

  const [phase, setPhase] = useState<WizardPhase>("type");
  const [countryCode, setCountryCode] = useState("+91");
  const [localPhone, setLocalPhone] = useState("");
  const [attemptId, setAttemptId] = useState("");
  const [phoneMasked, setPhoneMasked] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [passwordHint, setPasswordHint] = useState<string | null>(null);
  const [connectedChannel, setConnectedChannel] = useState<ConnectedChannel | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const buildE164Phone = () => {
    const trimmed = localPhone.trim();
    if (trimmed.startsWith("+")) {
      return trimmed.replace(/[\s\-().]/g, "");
    }
    const digitsOnly = trimmed.replace(/\D/g, "");
    return `${countryCode}${digitsOnly}`;
  };

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const fullPhone = buildE164Phone();
    if (!/^\+[1-9]\d{6,14}$/.test(fullPhone)) {
      setErrorMsg("Please enter a valid international phone number.");
      return;
    }

    setSubmitting(true);
    try {
      const res: any = await apiClient.startTelegramPersonal(fullPhone);
      const data = res?.data ?? res;
      setAttemptId(data.attemptId);
      setPhoneMasked(data.phoneMasked || fullPhone);
      setCode("");
      setPhase("code");
      toast({
        title: "Code Sent",
        message: "Check your Telegram app for the login verification code.",
        type: "success",
      });
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to send verification code.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleaned = code.replace(/\s+/g, "").trim();
    if (!/^\d{4,8}$/.test(cleaned)) {
      setErrorMsg("Enter the numeric verification code sent to your Telegram app.");
      return;
    }

    setSubmitting(true);
    try {
      const res: any = await apiClient.verifyTelegramPersonalCode(attemptId, cleaned);
      const data = res?.data ?? res;
      setCode("");

      if (data.status === "PASSWORD_REQUIRED") {
        setPasswordHint(data.passwordHint || null);
        setPassword("");
        setPhase("password");
        return;
      }

      if (data.channel) {
        setConnectedChannel(data.channel);
        setPhase("success");
        onConnected(data.channel);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Verification failed. Please check your code.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!password) {
      setErrorMsg("Please enter your Telegram two-step verification password.");
      return;
    }

    setSubmitting(true);
    const submittedPassword = password;
    setPassword("");
    try {
      const res: any = await apiClient.verifyTelegramPersonalPassword(attemptId, submittedPassword);
      const data = res?.data ?? res;
      if (data.channel) {
        setConnectedChannel(data.channel);
        setPhase("success");
        onConnected(data.channel);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Incorrect two-step verification password.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="flex items-center gap-3 p-3 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-900/60">
        <div className="w-9 h-9 rounded-lg bg-[#2AABEE] text-white flex items-center justify-center shrink-0">
          <TelegramIcon className="w-5 h-5" />
        </div>
        <div className="text-xs">
          <div className="font-bold text-slate-900 dark:text-white">Telegram Personal Account (MTProto)</div>
          <div className="text-slate-600 dark:text-slate-300">
            Securely authorize Noxira to sync your personal Telegram 1:1 chats into the Unified Inbox.
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 font-medium">
          {errorMsg}
        </div>
      )}

      {/* Step 1: Select Personal Account */}
      {phase === "type" && (
        <div className="space-y-3">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Select how you want to connect Telegram to this workspace:
          </p>

          <div className="grid grid-cols-1 gap-2.5">
            <button
              type="button"
              onClick={() => setPhase("phone")}
              className="p-3.5 rounded-xl border-2 border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 text-left flex items-start justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-start gap-3">
                <UserCheck className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    Personal Telegram Account
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                    Sign in using your phone number, verification code, and optional 2FA password.
                  </div>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                Available
              </span>
            </button>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 opacity-70 flex items-start justify-between gap-3 cursor-not-allowed">
              <div className="flex items-start gap-3">
                <Info className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-bold text-slate-700 dark:text-slate-300">
                    Telegram Bot
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Connect a BotFather token for automated bot channels.
                  </div>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                Coming Later
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <Button variant="outline" onClick={onBackToPlatforms} className="gap-1.5">
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </Button>
            <Button onClick={() => setPhase("phone")} className="gap-1.5">
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Step 2: Enter Phone Number */}
      {phase === "phone" && (
        <form onSubmit={handleSendCode} className="space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              Telegram Account Phone Number
            </label>
            <div className="flex gap-2">
              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="w-40 px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                disabled={submitting}
              >
                {COUNTRY_CODES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
              <div className="flex-1 relative">
                <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  type="tel"
                  value={localPhone}
                  onChange={(e) => setLocalPhone(e.target.value)}
                  placeholder="98765 43210"
                  className="pl-8"
                  disabled={submitting}
                  autoFocus
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Telegram will send a login code to your Telegram app or SMS. Your session is encrypted at rest using AES-256-GCM.
            </p>
          </div>

          <div className="flex items-center justify-between pt-2">
            <Button type="button" variant="outline" onClick={() => setPhase("type")} disabled={submitting}>
              Back
            </Button>
            <Button type="submit" disabled={submitting || !localPhone.trim()} className="gap-1.5">
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Sending Code...</span>
                </>
              ) : (
                <>
                  <span>Send Code</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Button>
          </div>
        </form>
      )}

      {/* Step 3: Verification Code */}
      {phase === "code" && (
        <form onSubmit={handleVerifyCode} className="space-y-4">
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              We sent a Telegram verification code for <strong>{phoneMasked}</strong>. Check your Telegram app.
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Verification Code
            </label>
            <Input
              type="text"
              inputMode="numeric"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="12345"
              maxLength={8}
              disabled={submitting}
              autoFocus
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setCode("");
                setErrorMsg(null);
                setPhase("phone");
              }}
              disabled={submitting}
            >
              Change Number
            </Button>
            <Button type="submit" disabled={submitting || !code.trim()} className="gap-1.5">
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verifying...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Verify Code</span>
                </>
              )}
            </Button>
          </div>
        </form>
      )}

      {/* Step 4: Two-Step Verification Password */}
      {phase === "password" && (
        <form onSubmit={handleVerifyPassword} className="space-y-4">
          <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
            <Lock className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Two-Step Verification Enabled</div>
              <div>
                Enter your Telegram cloud password to finish authorizing this session.
                {passwordHint ? ` Hint: ${passwordHint}` : ""}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Two-Step Verification Password
            </label>
            <div className="relative">
              <Input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your Telegram 2FA password"
                className="pr-10"
                disabled={submitting}
                autoFocus
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setPassword("");
                setPhase("phone");
              }}
              disabled={submitting}
            >
              Start Over
            </Button>
            <Button type="submit" disabled={submitting || !password} className="gap-1.5">
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Authorizing...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Complete Connection</span>
                </>
              )}
            </Button>
          </div>
        </form>
      )}

      {/* Step 5: Connected Confirmation */}
      {phase === "success" && connectedChannel && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-center gap-3.5">
            {connectedChannel.profileImage ? (
              <img
                src={connectedChannel.profileImage}
                alt={connectedChannel.name}
                className="w-12 h-12 rounded-full object-cover border border-emerald-300"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-[#2AABEE] text-white flex items-center justify-center shrink-0">
                <TelegramIcon className="w-6 h-6" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {connectedChannel.name}
                </span>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
                {connectedChannel.username || connectedChannel.identifier}
              </div>
              <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium mt-0.5">
                Connected &bull; Syncing recent private chats
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <Button onClick={onClose}>Done</Button>
          </div>
        </div>
      )}
    </div>
  );
}
