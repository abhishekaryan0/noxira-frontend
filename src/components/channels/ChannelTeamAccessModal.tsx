"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, Users, ShieldCheck, Star, Loader2, Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { apiClient } from "@/lib/api-client";
import { teamApi, TeamItem } from "@/lib/team-api";
import { ConnectedChannel, RoutingStrategy } from "@/types";

interface ChannelTeamAccessModalProps {
  channel: ConnectedChannel | null;
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const ROUTING_OPTIONS: Array<{
  value: RoutingStrategy;
  label: string;
  description: string;
}> = [
  {
    value: "MANUAL",
    label: "Manual Assignment",
    description: "Route new conversations to the default team queue without auto-assigning an agent.",
  },
  {
    value: "ROUND_ROBIN",
    label: "Round Robin",
    description: "Distribute new conversations sequentially across online agents in the default team.",
  },
  {
    value: "BALANCED",
    label: "Balanced Workload",
    description: "Assign new conversations to the online agent with the fewest active chats.",
  },
];

export function ChannelTeamAccessModal({
  channel,
  isOpen,
  onClose,
  onSaved,
}: ChannelTeamAccessModalProps) {
  const [teams, setTeams] = useState<TeamItem[]>([]);
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>([]);
  const [defaultRoutingTeamId, setDefaultRoutingTeamId] = useState<string | null>(null);
  const [routingStrategy, setRoutingStrategy] = useState<RoutingStrategy>("MANUAL");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !channel) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    Promise.all([
      teamApi.listTeams().catch(() => ({ teams: [] as TeamItem[] })),
      apiClient.getChannelTeams(channel.id).catch(() => null),
    ])
      .then(([teamsRes, channelTeamsRes]: [any, any]) => {
        if (cancelled) return;
        const allTeams: TeamItem[] = teamsRes?.teams || [];
        setTeams(allTeams);

        const assigned =
          channelTeamsRes?.teams ||
          channel.assignedTeams?.map((t) => ({
            teamId: t.id,
            isDefaultRoutingTeam: t.isDefaultRoutingTeam,
          })) ||
          [];

        const ids = assigned.map((t: any) => t.teamId || t.id);
        setSelectedTeamIds(ids);

        const defaultTeam =
          channelTeamsRes?.defaultRoutingTeamId ||
          assigned.find((t: any) => t.isDefaultRoutingTeam)?.teamId ||
          channel.defaultRoutingTeamId ||
          null;
        setDefaultRoutingTeamId(defaultTeam && ids.includes(defaultTeam) ? defaultTeam : null);

        setRoutingStrategy(
          (channelTeamsRes?.routingStrategy ||
            channel.routingStrategy ||
            "MANUAL") as RoutingStrategy,
        );
      })
      .catch((err: any) => {
        if (!cancelled) {
          setError(err?.message || "Failed to load teams");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, channel]);

  if (!isOpen || !channel || typeof document === "undefined") return null;

  const toggleTeam = (teamId: string) => {
    setSelectedTeamIds((prev) => {
      if (prev.includes(teamId)) {
        const next = prev.filter((id) => id !== teamId);
        if (defaultRoutingTeamId === teamId) {
          setDefaultRoutingTeamId(next[0] ?? null);
        }
        return next;
      }
      const next = [...prev, teamId];
      if (!defaultRoutingTeamId) {
        setDefaultRoutingTeamId(teamId);
      }
      return next;
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await apiClient.assignChannelTeams(channel.id, {
        teamIds: selectedTeamIds,
        defaultRoutingTeamId:
          defaultRoutingTeamId && selectedTeamIds.includes(defaultRoutingTeamId)
            ? defaultRoutingTeamId
            : null,
        routingStrategy,
      });
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err?.message || "Failed to save channel team access");
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] !mt-0 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Manage Team Access
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {channel.name} ({channel.identifier})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-800 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-10 text-slate-500 text-sm gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading teams...
            </div>
          ) : (
            <>
              {/* Authorized Teams */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Authorized Teams ({selectedTeamIds.length} selected)
                  </label>
                  <span className="text-[11px] text-slate-400">
                    Only members of selected teams can view this channel
                  </span>
                </div>

                {teams.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-4 text-center text-xs text-slate-500">
                    No teams created yet. Create a team in Team Management first.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {teams.map((team) => {
                      const isSelected = selectedTeamIds.includes(team.id);
                      const isDefault = defaultRoutingTeamId === team.id;

                      return (
                        <div
                          key={team.id}
                          className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 transition-colors ${
                            isSelected
                              ? "border-blue-500/60 bg-blue-50/50 dark:bg-blue-950/20"
                              : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleTeam(team.id)}
                            className="flex items-center gap-3 flex-1 text-left"
                          >
                            <div
                              className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                                isSelected
                                  ? "bg-blue-600 border-blue-600 text-white"
                                  : "border-slate-300 dark:border-slate-600"
                              }`}
                            >
                              {isSelected && <Check className="w-3.5 h-3.5" />}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-medium text-slate-900 dark:text-white">
                                  {team.name}
                                </span>
                                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                                  <Users className="w-3 h-3" />
                                  {team.memberCount}
                                </span>
                              </div>
                              {team.description && (
                                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                                  {team.description}
                                </p>
                              )}
                            </div>
                          </button>

                          {isSelected && (
                            <button
                              type="button"
                              onClick={() =>
                                setDefaultRoutingTeamId(isDefault ? null : team.id)
                              }
                              className={`ml-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
                                isDefault
                                  ? "bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-700"
                                  : "bg-white dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700 hover:text-slate-700"
                              }`}
                              title="Set as default routing team for new incoming messages"
                            >
                              <Star className={`w-3 h-3 ${isDefault ? "fill-current" : ""}`} />
                              {isDefault ? "Default Route" : "Set Default"}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Routing Strategy */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">
                  Incoming Conversation Routing
                </label>
                <div className="grid grid-cols-1 gap-2">
                  {ROUTING_OPTIONS.map((opt) => {
                    const active = routingStrategy === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setRoutingStrategy(opt.value)}
                        className={`text-left rounded-xl border px-3.5 py-2.5 transition-colors ${
                          active
                            ? "border-blue-500 bg-blue-50/50 dark:bg-blue-950/20"
                            : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium text-slate-900 dark:text-white">
                            {opt.label}
                          </span>
                          <span
                            className={`w-3.5 h-3.5 rounded-full border-2 ${
                              active
                                ? "border-blue-600 bg-blue-600"
                                : "border-slate-300 dark:border-slate-600"
                            }`}
                          />
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {opt.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving || loading}>
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                Saving...
              </>
            ) : (
              "Save Access Settings"
            )}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}
