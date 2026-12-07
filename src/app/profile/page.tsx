"use client";

import React, { useEffect, useState } from "react";
import { ClientLayout } from "@/components/client/ClientLayout";
import { useAuth } from "@/lib/auth-context";
import { getWorkspaceRole } from "@/lib/rbac";
import { teamApi } from "@/lib/team-api";
import { User, Mail, Shield, CircleDot, Building2, Users } from "lucide-react";

type AvailabilityValue = "ONLINE" | "AWAY" | "BUSY" | "OFFLINE";

const STATUS_OPTIONS: Array<{ value: AvailabilityValue; label: string; dotClass: string }> = [
  { value: "ONLINE", label: "Online", dotClass: "bg-emerald-500" },
  { value: "AWAY", label: "Away", dotClass: "bg-amber-500" },
  { value: "BUSY", label: "Busy", dotClass: "bg-rose-500" },
  { value: "OFFLINE", label: "Offline", dotClass: "bg-slate-400" },
];

export default function ProfilePage() {
  const { user } = useAuth();
  const role = getWorkspaceRole(user);
  const [availability, setAvailability] = useState<AvailabilityValue>("ONLINE");
  const [orgInfo, setOrgInfo] = useState<{
    name: string;
    industry?: string | null;
    status?: string | null;
    teamName?: string | null;
  } | null>(user?.organization || null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.teamMemberId) return;
    teamApi
      .getMyWorkspace()
      .then((ws) => {
        setAvailability((ws.availability || "online").toUpperCase() as AvailabilityValue);
        if (ws.organization) setOrgInfo(ws.organization);
      })
      .catch(() => {});
  }, [user?.teamMemberId]);

  const handleStatusChange = async (nextStatus: AvailabilityValue) => {
    if (!user?.teamMemberId) return;
    setSaving(true);
    setMessage(null);
    try {
      await teamApi.updateAvailability(user.teamMemberId, nextStatus);
      setAvailability(nextStatus);
      setMessage(`Availability updated to ${nextStatus.toLowerCase()}.`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to update availability.");
    } finally {
      setSaving(false);
    }
  };

  const roleLabel =
    role === "AGENT"
      ? "Support Agent"
      : role === "MANAGER"
      ? "Team Manager"
      : role === "CLIENT_OWNER"
      ? "Organization Owner"
      : "Superadmin";

  return (
    <ClientLayout>
      <div className="max-w-2xl space-y-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">My Profile</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            View your account details and manage your live availability status.
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-subtle space-y-5">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-blue-600 text-white flex items-center justify-center text-base font-bold">
              {(user?.name || "U")
                .split(" ")
                .filter(Boolean)
                .map((n) => n[0])
                .slice(0, 2)
                .join("")
                .toUpperCase()}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {user?.name || "Team Member"}
              </h2>
              <div className="text-xs text-slate-500 dark:text-slate-400">{roleLabel}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5 text-xs">
              <User className="w-4 h-4 text-slate-400" />
              <div>
                <div className="text-slate-400">Full Name</div>
                <div className="font-semibold text-slate-900 dark:text-white">
                  {user?.name || "—"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 text-xs">
              <Mail className="w-4 h-4 text-slate-400" />
              <div>
                <div className="text-slate-400">Email Address</div>
                <div className="font-semibold text-slate-900 dark:text-white">
                  {user?.email || "—"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 text-xs">
              <Shield className="w-4 h-4 text-slate-400" />
              <div>
                <div className="text-slate-400">Workspace Role</div>
                <div className="font-semibold text-slate-900 dark:text-white">{roleLabel}</div>
              </div>
            </div>

            {user?.teamMemberId && (
              <div className="flex items-center gap-2.5 text-xs">
                <CircleDot className="w-4 h-4 text-slate-400" />
                <div>
                  <div className="text-slate-400">Current Availability</div>
                  <div className="font-semibold text-slate-900 dark:text-white capitalize">
                    {availability.toLowerCase()}
                  </div>
                </div>
              </div>
            )}

            {orgInfo?.name && (
              <div className="flex items-center gap-2.5 text-xs">
                <Building2 className="w-4 h-4 text-slate-400" />
                <div>
                  <div className="text-slate-400">Company</div>
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {orgInfo.name}
                    {orgInfo.industry ? ` (${orgInfo.industry})` : ""}
                  </div>
                </div>
              </div>
            )}

            {orgInfo?.teamName && (
              <div className="flex items-center gap-2.5 text-xs">
                <Users className="w-4 h-4 text-slate-400" />
                <div>
                  <div className="text-slate-400">My Team</div>
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {orgInfo.teamName}
                  </div>
                </div>
              </div>
            )}
          </div>

          {user?.teamMemberId && (
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Update Availability
              </div>
              <div className="flex flex-wrap gap-2">
                {STATUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={saving}
                    onClick={() => handleStatusChange(opt.value)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      availability === opt.value
                        ? "border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${opt.dotClass}`} />
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
              {message && (
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">{message}</p>
              )}
            </div>
          )}
        </div>
      </div>
    </ClientLayout>
  );
}
