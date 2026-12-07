"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { teamApi } from "@/lib/team-api";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { formatDateTime } from "@/lib/utils";
import { AlertCircle, CheckCircle2, Lock, ShieldCheck } from "lucide-react";

export default function AcceptTeamInvitePage() {
  const params = useParams();
  const router = useRouter();
  const token = typeof params?.token === "string" ? params.token : "";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [invite, setInvite] = useState<{
    name: string;
    email: string;
    invitedRole: string;
    organizationName: string;
    teamName: string | null;
    welcomeMessage: string | null;
    expiresAt: string;
  } | null>(null);

  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    if (!token) {
      setError("Invalid invitation link.");
      setLoading(false);
      return;
    }
    teamApi
      .verifyPublicInvite(token)
      .then((data) => {
        setInvite(data);
        setFullName(data.name);
      })
      .catch((err: any) => {
        setError(err.message || "This invitation link is invalid or has expired.");
      })
      .finally(() => setLoading(false));
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      await teamApi.acceptPublicInvite(token, password, fullName.trim() || undefined);
      setAccepted(true);
    } catch (err: any) {
      setError(err.message || "Failed to activate your account.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-lg p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">Smsunmukt Team Invite</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">Accept your workspace invitation</p>
          </div>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-slate-500">Verifying invitation...</div>
        ) : accepted ? (
          <div className="space-y-4 text-center py-4">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
            <div className="space-y-1">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Account Activated</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                You have joined <strong>{invite?.organizationName}</strong>. You can now sign in with{" "}
                <strong>{invite?.email}</strong>.
              </p>
            </div>
            <Button onClick={() => router.push("/login")} className="w-full bg-blue-600 text-white">
              Go to Login
            </Button>
          </div>
        ) : error && !invite ? (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Invitation Unavailable</div>
              <p className="mt-1">{error}</p>
            </div>
          </div>
        ) : (
          invite && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                <div>
                  Organization: <strong className="text-slate-900 dark:text-white">{invite.organizationName}</strong>
                </div>
                <div>
                  Role: <strong className="capitalize text-slate-900 dark:text-white">{invite.invitedRole}</strong>
                  {invite.teamName ? ` • Team: ${invite.teamName}` : ""}
                </div>
                <div className="text-[11px] text-slate-500">
                  Expires: {formatDateTime(invite.expiresAt)}
                </div>
                {invite.welcomeMessage && (
                  <div className="pt-1.5 mt-1.5 border-t border-slate-200 dark:border-slate-700 italic text-slate-600 dark:text-slate-300">
                    “{invite.welcomeMessage}”
                  </div>
                )}
              </div>

              {error && (
                <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Full Name
                </label>
                <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Create Password
                </label>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Confirm Password
                </label>
                <Input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  required
                />
              </div>

              <Button
                type="submit"
                disabled={submitting}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white gap-1.5"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{submitting ? "Activating Account..." : "Activate Account & Join Team"}</span>
              </Button>
            </form>
          )
        )}
      </div>
    </div>
  );
}
