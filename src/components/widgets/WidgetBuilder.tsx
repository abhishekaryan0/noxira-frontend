"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Code2,
  Copy,
  Globe,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Save,
  Send,
  Shield,
  Sparkles,
  Trash2,
  Undo2,
  AlertCircle,
} from "lucide-react";
import { useAppStore } from "@/lib/store";
import { useToast } from "@/components/ui/ToastContext";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { SelectFilter } from "@/components/shared/FilterControls";
import { WidgetPreview } from "@/components/widgets/WidgetPreview";
import {
  createDefaultWidgetConfig,
  widgetsApi,
  type FieldMode,
  type WebsiteWidgetDetail,
  type WidgetAnalyticsResponse,
  type WidgetConfig,
  type WidgetInstallationInfo,
} from "@/lib/widgets-api";
import { cn, formatDateTime, formatNumber, formatRelativeTime } from "@/lib/utils";

type BuilderTab =
  | "general"
  | "appearance"
  | "prechat"
  | "hours"
  | "behavior"
  | "domains"
  | "install";

const DAYS: Array<{ key: keyof WidgetConfig["businessHours"]["schedule"]; label: string }> = [
  { key: "mon", label: "Monday" },
  { key: "tue", label: "Tuesday" },
  { key: "wed", label: "Wednesday" },
  { key: "thu", label: "Thursday" },
  { key: "fri", label: "Friday" },
  { key: "sat", label: "Saturday" },
  { key: "sun", label: "Sunday" },
];

export function WidgetBuilder({ widgetId }: { widgetId?: string }) {
  const router = useRouter();
  const { teamMembers } = useAppStore();
  const { toast } = useToast();

  const [tab, setTab] = useState<BuilderTab>("general");
  const [loading, setLoading] = useState(Boolean(widgetId));
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const [widget, setWidget] = useState<WebsiteWidgetDetail | null>(null);
  const [config, setConfig] = useState<WidgetConfig>(() => createDefaultWidgetConfig());

  // Domains state
  const [domains, setDomains] = useState<string[]>(["localhost"]);
  const [domainRestricted, setDomainRestricted] = useState(true);
  const [newDomainInput, setNewDomainInput] = useState("");

  // Installation & analytics state
  const [installInfo, setInstallInfo] = useState<WidgetInstallationInfo | null>(null);
  const [testResult, setTestResult] = useState<{
    isInstalled: boolean;
    message: string;
    lastHeartbeatAt: string | null;
  } | null>(null);
  const [testingInstall, setTestingInstall] = useState(false);
  const [analytics, setAnalytics] = useState<WidgetAnalyticsResponse | null>(null);
  const [copied, setCopied] = useState(false);

  // Custom field draft
  const [cfLabel, setCfLabel] = useState("");

  useEffect(() => {
    if (!widgetId) return;
    setLoading(true);
    widgetsApi
      .getById(widgetId)
      .then((data) => {
        setWidget(data);
        setConfig(data.draftConfig);
        setDomains(data.domains.map((d) => d.domain));
        setDomainRestricted(data.domainRestricted);
      })
      .catch((err) => {
        toast({ title: "Error", message: err.message || "Failed to load widget", type: "error" });
      })
      .finally(() => setLoading(false));
  }, [widgetId, toast]);

  useEffect(() => {
    if (!widget?.id || tab !== "install") return;
    widgetsApi.getInstallation(widget.id).then(setInstallInfo).catch(() => {});
    widgetsApi.getAnalytics(widget.id, "30d").then(setAnalytics).catch(() => {});
  }, [widget?.id, tab]);

  const handleSaveDraft = async () => {
    setSaving(true);
    try {
      if (!widget) {
        const created = await widgetsApi.create({
          name: config.general.internalName.trim() || "Website Chat",
          domains,
          domainRestricted,
          config,
        });
        toast({ title: "Widget Created", message: "Saved as draft.", type: "success" });
        router.replace(`/widgets/${created.id}`);
        return;
      }
      const updated = await widgetsApi.saveDraft(widget.id, config);
      setWidget(updated);
      toast({ title: "Draft Saved", message: "Your changes are saved in draft.", type: "success" });
    } catch (err: any) {
      toast({ title: "Save Failed", message: err.message || "Could not save draft", type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    setPublishing(true);
    try {
      let targetId = widget?.id;
      if (!targetId) {
        const created = await widgetsApi.create({
          name: config.general.internalName.trim() || "Website Chat",
          domains,
          domainRestricted,
          config,
        });
        targetId = created.id;
      } else {
        await widgetsApi.saveDraft(targetId, config);
      }
      const published = await widgetsApi.publish(targetId);
      setWidget(published);
      toast({
        title: "Widget Published",
        message: `Live version v${published.publishedVersion} is now active.`,
        type: "success",
      });
      if (!widgetId) {
        router.replace(`/widgets/${published.id}`);
      }
    } catch (err: any) {
      toast({ title: "Publish Failed", message: err.message || "Could not publish widget", type: "error" });
    } finally {
      setPublishing(false);
    }
  };

  const handleDiscard = async () => {
    if (!widget?.id) {
      setConfig(createDefaultWidgetConfig());
      return;
    }
    try {
      const restored = await widgetsApi.discard(widget.id);
      setWidget(restored);
      setConfig(restored.draftConfig);
      toast({ title: "Changes Discarded", message: "Restored to last published config.", type: "info" });
    } catch (err: any) {
      toast({ title: "Error", message: err.message, type: "error" });
    }
  };

  const handleTogglePause = async () => {
    if (!widget) return;
    try {
      const paused = widget.status !== "paused";
      const updated = await widgetsApi.togglePause(widget.id, paused);
      setWidget(updated);
      toast({
        title: paused ? "Widget Paused" : "Widget Activated",
        message: paused ? "Widget will not load on external sites." : "Widget is active.",
        type: "success",
      });
    } catch (err: any) {
      toast({ title: "Error", message: err.message, type: "error" });
    }
  };

  const handleSaveDomains = async (nextDomains: string[], nextRestricted = domainRestricted) => {
    setDomains(nextDomains);
    setDomainRestricted(nextRestricted);
    if (!widget?.id) return;
    try {
      const updated = await widgetsApi.updateDomains(widget.id, nextDomains, nextRestricted);
      setWidget(updated);
      toast({ title: "Domains Updated", message: "Domain allowlist saved.", type: "success" });
    } catch (err: any) {
      toast({ title: "Invalid Domain", message: err.message, type: "error" });
    }
  };

  const handleAddDomain = () => {
    const clean = newDomainInput.trim();
    if (!clean) return;
    const next = Array.from(new Set([...domains, clean]));
    setNewDomainInput("");
    handleSaveDomains(next, domainRestricted);
  };

  const handleTestInstall = async () => {
    if (!widget?.id) return;
    setTestingInstall(true);
    try {
      const res = await widgetsApi.testInstallation(widget.id);
      setTestResult(res);
    } catch (err: any) {
      toast({ title: "Test Failed", message: err.message, type: "error" });
    } finally {
      setTestingInstall(false);
    }
  };

  const handleCopySnippet = () => {
    if (!installInfo?.snippet) return;
    navigator.clipboard.writeText(installInfo.snippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({ title: "Snippet Copied", message: "Paste it before </body> on your site.", type: "success" });
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
        Loading widget configuration...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {widget ? config.general.internalName : "Create Website Chat Widget"}
            </h1>
            {widget && <StatusBadge status={widget.status} />}
            {widget?.hasUnpublishedChanges && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                Unpublished Draft
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Customize appearance, visitor pre-chat form, business hours, and install live chat on your website.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {widget?.publishedConfig && widget.hasUnpublishedChanges && (
            <Button variant="outline" size="sm" onClick={handleDiscard} className="gap-1.5">
              <Undo2 className="w-3.5 h-3.5" />
              <span>Discard</span>
            </Button>
          )}
          {widget && (
            <Button variant="outline" size="sm" onClick={handleTogglePause} className="gap-1.5">
              {widget.status === "paused" ? (
                <>
                  <PlayCircle className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Activate</span>
                </>
              ) : (
                <>
                  <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                  <span>Pause</span>
                </>
              )}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={handleSaveDraft} disabled={saving} className="gap-1.5">
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? "Saving..." : "Save Draft"}</span>
          </Button>
          <Button
            size="sm"
            onClick={handlePublish}
            disabled={publishing}
            className="gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{publishing ? "Publishing..." : "Publish Changes"}</span>
          </Button>
        </div>
      </div>

      {/* Two-Column Builder + Live Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Configuration Form */}
        <div className="xl:col-span-7 space-y-4">
          {/* Section Tabs */}
          <div className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200/80 dark:border-slate-700/50">
            {(
              [
                { id: "general", label: "General" },
                { id: "appearance", label: "Appearance" },
                { id: "prechat", label: "Pre-chat Form" },
                { id: "hours", label: "Hours & Offline" },
                { id: "behavior", label: "Behaviour & Routing" },
                { id: "domains", label: "Domains" },
                { id: "install", label: "Install & Analytics" },
              ] as { id: BuilderTab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors",
                  tab === t.id
                    ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-5">
            {tab === "general" && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Internal Widget Name <span className="text-slate-400 font-normal">(Dashboard only)</span>
                  </label>
                  <Input
                    value={config.general.internalName}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, general: { ...c.general, internalName: e.target.value } }))
                    }
                    placeholder="e.g. Main Website Chat"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Widget Title <span className="text-slate-400 font-normal">(Shown to visitors)</span>
                  </label>
                  <Input
                    value={config.general.visitorTitle}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, general: { ...c.general, visitorTitle: e.target.value } }))
                    }
                    placeholder="Chat with us"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Subtitle / Response Expectation
                  </label>
                  <Input
                    value={config.general.subtitle}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, general: { ...c.general, subtitle: e.target.value } }))
                    }
                    placeholder="Typically replies within a few minutes"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Welcome Message
                  </label>
                  <textarea
                    rows={3}
                    value={config.general.welcomeMessage}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, general: { ...c.general, welcomeMessage: e.target.value } }))
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Default Language
                  </label>
                  <SelectFilter
                    value={config.general.defaultLanguage}
                    onChange={(val) =>
                      setConfig((c) => ({ ...c, general: { ...c.general, defaultLanguage: val } }))
                    }
                    options={[
                      { value: "en", label: "English (en)" },
                      { value: "hi", label: "Hindi (hi)" },
                    ]}
                  />
                </div>
              </div>
            )}

            {tab === "appearance" && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(
                    [
                      { key: "primaryColor", label: "Primary Brand Color" },
                      { key: "launcherBgColor", label: "Launcher Background" },
                      { key: "headerBgColor", label: "Header Background" },
                      { key: "visitorBubbleColor", label: "Visitor Bubble Color" },
                      { key: "agentBubbleColor", label: "Agent Bubble Color" },
                      { key: "textColor", label: "Text Color" },
                    ] as Array<{ key: keyof WidgetConfig["appearance"]; label: string }>
                  ).map((item) => (
                    <div key={item.key}>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        {item.label}
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={String(config.appearance[item.key] || "#2563EB")}
                          onChange={(e) =>
                            setConfig((c) => ({
                              ...c,
                              appearance: { ...c.appearance, [item.key]: e.target.value },
                            }))
                          }
                          className="h-9 w-11 rounded border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent p-0.5"
                        />
                        <Input
                          value={String(config.appearance[item.key] || "")}
                          onChange={(e) =>
                            setConfig((c) => ({
                              ...c,
                              appearance: { ...c.appearance, [item.key]: e.target.value },
                            }))
                          }
                          className="font-mono text-xs h-9"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Launcher Position
                    </label>
                    <SelectFilter
                      value={config.appearance.launcherPosition}
                      onChange={(val) =>
                        setConfig((c) => ({
                          ...c,
                          appearance: { ...c.appearance, launcherPosition: val as "bottom-right" | "bottom-left" },
                        }))
                      }
                      options={[
                        { value: "bottom-right", label: "Bottom Right" },
                        { value: "bottom-left", label: "Bottom Left" },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Button Size
                    </label>
                    <SelectFilter
                      value={config.appearance.launcherSize}
                      onChange={(val) =>
                        setConfig((c) => ({
                          ...c,
                          appearance: { ...c.appearance, launcherSize: val as "sm" | "md" | "lg" },
                        }))
                      }
                      options={[
                        { value: "sm", label: "Compact" },
                        { value: "md", label: "Medium" },
                        { value: "lg", label: "Large" },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Launcher Icon
                    </label>
                    <SelectFilter
                      value={config.appearance.launcherIcon}
                      onChange={(val) =>
                        setConfig((c) => ({
                          ...c,
                          appearance: {
                            ...c.appearance,
                            launcherIcon: val as WidgetConfig["appearance"]["launcherIcon"],
                          },
                        }))
                      }
                      options={[
                        { value: "chat", label: "Chat Bubble" },
                        { value: "message", label: "Circle Message" },
                        { value: "headset", label: "Support Headset" },
                        { value: "sparkles", label: "Sparkles" },
                      ]}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Width (px)
                    </label>
                    <Input
                      type="number"
                      min={320}
                      max={480}
                      value={config.appearance.desktopWidth}
                      onChange={(e) =>
                        setConfig((c) => ({
                          ...c,
                          appearance: { ...c.appearance, desktopWidth: Number(e.target.value) || 380 },
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Height (px)
                    </label>
                    <Input
                      type="number"
                      min={440}
                      max={720}
                      value={config.appearance.desktopHeight}
                      onChange={(e) =>
                        setConfig((c) => ({
                          ...c,
                          appearance: { ...c.appearance, desktopHeight: Number(e.target.value) || 580 },
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Corner Radius (px)
                    </label>
                    <Input
                      type="number"
                      min={4}
                      max={28}
                      value={config.appearance.borderRadius}
                      onChange={(e) =>
                        setConfig((c) => ({
                          ...c,
                          appearance: { ...c.appearance, borderRadius: Number(e.target.value) || 16 },
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-5 pt-2">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.appearance.showUnreadBadge}
                      onChange={(e) =>
                        setConfig((c) => ({
                          ...c,
                          appearance: { ...c.appearance, showUnreadBadge: e.target.checked },
                        }))
                      }
                    />
                    Show unread badge
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.appearance.showTeamAvatar}
                      onChange={(e) =>
                        setConfig((c) => ({
                          ...c,
                          appearance: { ...c.appearance, showTeamAvatar: e.target.checked },
                        }))
                      }
                    />
                    Show team avatar
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.appearance.showPoweredBy}
                      onChange={(e) =>
                        setConfig((c) => ({
                          ...c,
                          appearance: { ...c.appearance, showPoweredBy: e.target.checked },
                        }))
                      }
                    />
                    Show Powered-by footer
                  </label>
                </div>
              </div>
            )}

            {tab === "prechat" && (
              <div className="space-y-4">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.preChat.enabled}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, preChat: { ...c.preChat, enabled: e.target.checked } }))
                    }
                  />
                  Collect visitor information before starting chat
                </label>

                <div className="space-y-3 pt-2">
                  {(
                    [
                      { key: "nameMode", label: "Visitor Name" },
                      { key: "emailMode", label: "Email Address" },
                      { key: "phoneMode", label: "Phone Number" },
                    ] as Array<{ key: "nameMode" | "emailMode" | "phoneMode"; label: string }>
                  ).map((f) => (
                    <div
                      key={f.key}
                      className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40"
                    >
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {f.label}
                      </span>
                      <SelectFilter
                        value={config.preChat[f.key]}
                        onChange={(val) =>
                          setConfig((c) => ({
                            ...c,
                            preChat: { ...c.preChat, [f.key]: val as FieldMode },
                          }))
                        }
                        options={[
                          { value: "required", label: "Required" },
                          { value: "optional", label: "Optional" },
                          { value: "hidden", label: "Don't ask" },
                        ]}
                      />
                    </div>
                  ))}
                </div>

                {/* Custom Fields */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Custom Pre-chat Fields
                  </div>
                  <div className="flex gap-2">
                    <Input
                      value={cfLabel}
                      onChange={(e) => setCfLabel(e.target.value)}
                      placeholder="e.g. Company Name, Order Number..."
                      className="flex-1"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const label = cfLabel.trim();
                        if (!label) return;
                        const key = label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "field";
                        setConfig((c) => ({
                          ...c,
                          preChat: {
                            ...c.preChat,
                            customFields: [
                              ...c.preChat.customFields,
                              { key: `${key}_${c.preChat.customFields.length + 1}`, label, type: "text", mode: "optional" },
                            ],
                          },
                        }));
                        setCfLabel("");
                      }}
                    >
                      <Plus className="w-3.5 h-3.5 mr-1" />
                      Add Field
                    </Button>
                  </div>
                  {config.preChat.customFields.map((cf, idx) => (
                    <div
                      key={cf.key}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs"
                    >
                      <span className="font-medium text-slate-800 dark:text-slate-200">{cf.label}</span>
                      <div className="flex items-center gap-2">
                        <SelectFilter
                          value={cf.mode}
                          onChange={(val) =>
                            setConfig((c) => ({
                              ...c,
                              preChat: {
                                ...c.preChat,
                                customFields: c.preChat.customFields.map((x, i) =>
                                  i === idx ? { ...x, mode: val as FieldMode } : x,
                                ),
                              },
                            }))
                          }
                          options={[
                            { value: "required", label: "Required" },
                            { value: "optional", label: "Optional" },
                            { value: "hidden", label: "Hidden" },
                          ]}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setConfig((c) => ({
                              ...c,
                              preChat: {
                                ...c.preChat,
                                customFields: c.preChat.customFields.filter((_, i) => i !== idx),
                              },
                            }))
                          }
                          className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === "hours" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.businessHours.enabled}
                      onChange={(e) =>
                        setConfig((c) => ({
                          ...c,
                          businessHours: { ...c.businessHours, enabled: e.target.checked },
                        }))
                      }
                    />
                    Enable business hours schedule
                  </label>

                  <div className="flex items-center gap-2">
                    <SelectFilter
                      label="Timezone"
                      value={config.businessHours.timezone}
                      onChange={(val) =>
                        setConfig((c) => ({
                          ...c,
                          businessHours: { ...c.businessHours, timezone: val },
                        }))
                      }
                      options={[
                        { value: "Asia/Kolkata", label: "Asia/Kolkata (IST)" },
                        { value: "UTC", label: "UTC" },
                        { value: "America/New_York", label: "America/New_York" },
                        { value: "Europe/London", label: "Europe/London" },
                        { value: "Asia/Dubai", label: "Asia/Dubai" },
                      ]}
                    />
                    <SelectFilter
                      label="Status"
                      value={config.businessHours.manualOverride}
                      onChange={(val) =>
                        setConfig((c) => ({
                          ...c,
                          businessHours: {
                            ...c.businessHours,
                            manualOverride: val as "auto" | "online" | "offline",
                          },
                        }))
                      }
                      options={[
                        { value: "auto", label: "Follow Schedule" },
                        { value: "online", label: "Force Online" },
                        { value: "offline", label: "Force Offline" },
                      ]}
                    />
                  </div>
                </div>

                {config.businessHours.enabled && (
                  <div className="space-y-2">
                    {DAYS.map(({ key, label }) => {
                      const day = config.businessHours.schedule[key];
                      const first = day.intervals[0] || { start: "09:00", end: "18:00" };
                      return (
                        <div
                          key={key}
                          className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs"
                        >
                          <label className="inline-flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200 w-28">
                            <input
                              type="checkbox"
                              checked={day.enabled}
                              onChange={(e) =>
                                setConfig((c) => ({
                                  ...c,
                                  businessHours: {
                                    ...c.businessHours,
                                    schedule: {
                                      ...c.businessHours.schedule,
                                      [key]: {
                                        enabled: e.target.checked,
                                        intervals: e.target.checked
                                          ? day.intervals.length
                                            ? day.intervals
                                            : [{ start: "09:00", end: "18:00" }]
                                          : [],
                                      },
                                    },
                                  },
                                }))
                              }
                            />
                            {label}
                          </label>
                          {day.enabled ? (
                            <div className="flex items-center gap-2">
                              <input
                                type="time"
                                value={first.start}
                                onChange={(e) =>
                                  setConfig((c) => ({
                                    ...c,
                                    businessHours: {
                                      ...c.businessHours,
                                      schedule: {
                                        ...c.businessHours.schedule,
                                        [key]: { enabled: true, intervals: [{ start: e.target.value, end: first.end }] },
                                      },
                                    },
                                  }))
                                }
                                className="h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                              />
                              <span className="text-slate-400">to</span>
                              <input
                                type="time"
                                value={first.end}
                                onChange={(e) =>
                                  setConfig((c) => ({
                                    ...c,
                                    businessHours: {
                                      ...c.businessHours,
                                      schedule: {
                                        ...c.businessHours.schedule,
                                        [key]: { enabled: true, intervals: [{ start: first.start, end: e.target.value }] },
                                      },
                                    },
                                  }))
                                }
                                className="h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                              />
                            </div>
                          ) : (
                            <span className="text-slate-400">Closed</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Offline Message
                  </label>
                  <textarea
                    rows={2}
                    value={config.offline.message}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, offline: { ...c.offline, message: e.target.value } }))
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                  <div className="flex flex-wrap gap-5">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={config.offline.allowStartConversation}
                        onChange={(e) =>
                          setConfig((c) => ({
                            ...c,
                            offline: { ...c.offline, allowStartConversation: e.target.checked },
                          }))
                        }
                      />
                      Allow visitors to leave offline messages
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={config.offline.requireContactForFollowUp}
                        onChange={(e) =>
                          setConfig((c) => ({
                            ...c,
                            offline: { ...c.offline, requireContactForFollowUp: e.target.checked },
                          }))
                        }
                      />
                      Require email or phone for follow-up
                    </label>
                  </div>
                </div>
              </div>
            )}

            {tab === "behavior" && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(
                    [
                      { key: "showOnMobile", label: "Show widget on mobile" },
                      { key: "showOnlineIndicator", label: "Show online/offline indicator" },
                      { key: "allowAttachments", label: "Allow visitor file attachments" },
                      { key: "allowLinks", label: "Allow visitors to send links" },
                      { key: "allowReopen", label: "Allow reopening resolved chats" },
                      { key: "showHistoryForReturning", label: "Show history for returning visitors" },
                      { key: "autoOpen", label: "Auto-open widget on page load" },
                    ] as Array<{ key: keyof WidgetConfig["behavior"]; label: string }>
                  ).map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center gap-2.5 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(config.behavior[item.key])}
                        onChange={(e) =>
                          setConfig((c) => ({
                            ...c,
                            behavior: { ...c.behavior, [item.key]: e.target.checked },
                          }))
                        }
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Default Assigned Agent
                    </label>
                    <SelectFilter
                      value={config.routing.defaultAgentId || ""}
                      onChange={(val) =>
                        setConfig((c) => ({ ...c, routing: { ...c.routing, defaultAgentId: val } }))
                      }
                      options={[
                        { value: "", label: "Round-robin / Unassigned" },
                        ...teamMembers.map((m) => ({ value: m.id, label: m.name })),
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Default Team
                    </label>
                    <Input
                      value={config.routing.defaultTeam}
                      onChange={(e) =>
                        setConfig((c) => ({ ...c, routing: { ...c.routing, defaultTeam: e.target.value } }))
                      }
                      placeholder="Support"
                    />
                  </div>
                </div>
              </div>
            )}

            {tab === "domains" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Shield className="w-4 h-4 text-blue-600" />
                      <span>Authorized Domains</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Only websites on these hostnames can load this widget. Includes localhost for testing.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={domainRestricted}
                      onChange={(e) => handleSaveDomains(domains, e.target.checked)}
                    />
                    Enforce allowlist
                  </label>
                </div>

                <div className="flex gap-2">
                  <Input
                    value={newDomainInput}
                    onChange={(e) => setNewDomainInput(e.target.value)}
                    placeholder="e.g. app.yourcompany.com or localhost"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddDomain();
                      }
                    }}
                  />
                  <Button type="button" variant="outline" size="sm" onClick={handleAddDomain}>
                    <Plus className="w-3.5 h-3.5 mr-1" />
                    Add Domain
                  </Button>
                </div>

                <div className="space-y-2">
                  {domains.length === 0 ? (
                    <div className="text-xs text-slate-400 py-4 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                      No domains configured yet.
                    </div>
                  ) : (
                    domains.map((dom) => (
                      <div
                        key={dom}
                        className="flex items-center justify-between px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <Globe className="w-3.5 h-3.5 text-slate-400" />
                          <span className="font-mono font-medium text-slate-800 dark:text-slate-200">{dom}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSaveDomains(domains.filter((d) => d !== dom), domainRestricted)}
                          className="text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 p-1 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {tab === "install" && (
              <div className="space-y-5">
                {!widget ? (
                  <div className="text-xs text-slate-500 py-6 text-center">
                    Save or publish your widget first to generate your installation code.
                  </div>
                ) : (
                  <>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <Code2 className="w-4 h-4 text-blue-600" />
                          <span>JavaScript Installation Snippet</span>
                        </span>
                        <Button variant="outline" size="sm" onClick={handleCopySnippet} className="h-7 text-xs gap-1">
                          <Copy className="w-3.5 h-3.5" />
                          <span>{copied ? "Copied" : "Copy Code"}</span>
                        </Button>
                      </div>
                      <pre className="p-3.5 rounded-lg bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
                        {installInfo?.snippet || "Loading snippet..."}
                      </pre>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Paste this snippet before the closing <code className="font-mono">&lt;/body&gt;</code> tag or in your React/Next.js root layout.
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          Installation Verification
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {testResult?.message ||
                            (installInfo?.installationStatus === "installed"
                              ? `Active on ${installInfo.installationDomain} (${formatRelativeTime(installInfo.lastHeartbeatAt)})`
                              : "Status: Not yet detected on a live website.")}
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleTestInstall}
                        disabled={testingInstall}
                        className="gap-1.5"
                      >
                        <RefreshCw className={cn("w-3.5 h-3.5", testingInstall && "animate-spin")} />
                        <span>Test Installation</span>
                      </Button>
                    </div>

                    {testResult && (
                      <div
                        className={cn(
                          "p-3 rounded-lg border text-xs flex items-center gap-2",
                          testResult.isInstalled
                            ? "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-300"
                            : "bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/30 dark:border-amber-800 dark:text-amber-300",
                        )}
                      >
                        {testResult.isInstalled ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                        ) : (
                          <AlertCircle className="w-4 h-4 shrink-0" />
                        )}
                        <span>
                          {testResult.message}
                          {testResult.lastHeartbeatAt && ` Last heartbeat: ${formatDateTime(testResult.lastHeartbeatAt)}`}
                        </span>
                      </div>
                    )}

                    {analytics && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                        {[
                          { label: "Widget Loads", val: analytics.metrics.widgetLoads },
                          { label: "Unique Visitors", val: analytics.metrics.uniqueVisitors },
                          { label: "Conversations", val: analytics.metrics.totalConversations },
                          { label: "Messages Received", val: analytics.metrics.messagesReceived },
                          { label: "Messages Sent", val: analytics.metrics.messagesSent },
                          { label: "Offline Messages", val: analytics.metrics.offlineConversations },
                        ].map((m) => (
                          <div
                            key={m.label}
                            className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30"
                          >
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">{m.label}</div>
                            <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                              {formatNumber(m.val)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Sticky Live Preview */}
        <div className="xl:col-span-5 xl:sticky xl:top-6">
          <WidgetPreview config={config} />
        </div>
      </div>
    </div>
  );
}
