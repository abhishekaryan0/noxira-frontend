"use client";

import React, { useState, useRef } from "react";
import {
  Upload,
  Sparkles,
  Trash2,
  RotateCcw,
  Check,
  X,
  Image as ImageIcon,
  AlertCircle,
  Loader2,
  Save,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/ToastContext";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { apiClient } from "@/lib/api-client";
import { useBrand } from "@/lib/brand-context";
import {
  BrandSlotKey,
  DEFAULT_BRAND_ASSETS,
  resolveBrandAssetUrl,
} from "@/lib/brand-config";

interface SlotMeta {
  key: BrandSlotKey;
  label: string;
  description: string;
  previewBg: "light" | "dark" | "checker";
  accept: string;
}

const BRAND_SLOT_LIST: SlotMeta[] = [
  {
    key: "applicationLogo",
    label: "Main Logo",
    description: "Primary brand logo used across the platform",
    previewBg: "checker",
    accept: "image/png,image/jpeg,image/webp,image/svg+xml",
  },
  {
    key: "applicationLogoLight",
    label: "Logo for Light Backgrounds",
    description: "Used on light sidebars, headers, and landing page",
    previewBg: "light",
    accept: "image/png,image/jpeg,image/webp,image/svg+xml",
  },
  {
    key: "applicationLogoDark",
    label: "Logo for Dark Backgrounds",
    description: "Used on dark sidebars and dark mode surfaces",
    previewBg: "dark",
    accept: "image/png,image/jpeg,image/webp,image/svg+xml",
  },
  {
    key: "applicationIcon",
    label: "Icon-Only Logo",
    description: "Square mark used in collapsed sidebars and badges",
    previewBg: "checker",
    accept: "image/png,image/jpeg,image/webp,image/svg+xml",
  },
  {
    key: "loginLogo",
    label: "Login Page Logo",
    description: "Displayed on Client & Admin login portals",
    previewBg: "light",
    accept: "image/png,image/jpeg,image/webp,image/svg+xml",
  },
  {
    key: "favicon",
    label: "Favicon",
    description: "Browser tab icon (recommended 32x32 or 64x64 PNG/ICO/SVG)",
    previewBg: "checker",
    accept: "image/png,image/svg+xml,image/x-icon,image/webp",
  },
  {
    key: "appIcon",
    label: "Browser / PWA App Icon",
    description: "Optional high-res app icon (192x192 or 512x512 PNG)",
    previewBg: "checker",
    accept: "image/png,image/webp,image/svg+xml",
  },
];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

export function BrandSettingsPanel() {
  const { brand, setBrandConfig, refreshBrand } = useBrand();
  const { toast } = useToast();

  const [appName, setAppName] = useState(brand.applicationName);
  const [tagline, setTagline] = useState(brand.applicationTagline);
  const [supportEmail, setSupportEmail] = useState(brand.supportEmail);
  const [savingText, setSavingText] = useState(false);
  const [resetting, setResetting] = useState(false);

  const [activeSlot, setActiveSlot] = useState<BrandSlotKey | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<BrandSlotKey | null>(null);

  // Pending upload preview before saving
  const [pendingUpload, setPendingUpload] = useState<{
    slot: BrandSlotKey;
    fileName: string;
    mimeType: string;
    contentBase64: string;
    previewUrl: string;
    sizeBytes: number;
  } | null>(null);
  const [uploading, setUploading] = useState(false);

  // Last uploaded asset per slot (for background removal)
  const [uploadedAssets, setUploadedAssets] = useState<Record<string, { id: string; url: string; mimeType: string }>>({});
  const [removingBgSlot, setRemovingBgSlot] = useState<BrandSlotKey | null>(null);
  const [bgCompare, setBgCompare] = useState<{
    slot: BrandSlotKey;
    originalUrl: string;
    processedId: string;
    processedUrl: string;
  } | null>(null);
  const [bgError, setBgError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSaveText = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingText(true);
    try {
      const res = await apiClient.updateBrandText({
        applicationName: appName,
        applicationTagline: tagline,
        supportEmail,
      });
      if (res.success && res.data) {
        setBrandConfig(res.data);
        toast({ title: "Brand Updated", message: "Application name and metadata saved.", type: "success" });
      } else {
        toast({ title: "Update Failed", message: res.error || "Could not update brand settings", type: "error" });
      }
    } finally {
      setSavingText(false);
    }
  };

  const handleFileSelected = async (slot: BrandSlotKey, file: File) => {
    setBgError(null);
    const allowed = ["image/png", "image/jpeg", "image/jpg", "image/webp", "image/svg+xml", "image/x-icon", "image/vnd.microsoft.icon"];
    if (!allowed.includes(file.type)) {
      toast({ title: "Invalid File Type", message: "Please select PNG, JPG, JPEG, SVG, or WebP.", type: "error" });
      return;
    }
    const maxBytes = slot === "favicon" ? 1 * 1024 * 1024 : 2 * 1024 * 1024;
    if (file.size > maxBytes) {
      toast({
        title: "File Too Large",
        message: `Maximum allowed size for this slot is ${Math.round(maxBytes / (1024 * 1024))}MB.`,
        type: "error",
      });
      return;
    }

    const dataUrl = await fileToBase64(file);
    setPendingUpload({
      slot,
      fileName: file.name,
      mimeType: file.type,
      contentBase64: dataUrl,
      previewUrl: dataUrl,
      sizeBytes: file.size,
    });
  };

  const handleConfirmUpload = async () => {
    if (!pendingUpload) return;
    setUploading(true);
    setBgError(null);
    try {
      const res = await apiClient.uploadBrandAsset({
        slot: pendingUpload.slot,
        fileName: pendingUpload.fileName,
        mimeType: pendingUpload.mimeType,
        contentBase64: pendingUpload.contentBase64,
      });
      if (res.success && res.data) {
        setBrandConfig(res.data.brand);
        setUploadedAssets((prev) => ({
          ...prev,
          [pendingUpload.slot]: {
            id: res.data.asset.id,
            url: resolveBrandAssetUrl(res.data.asset.url, DEFAULT_BRAND_ASSETS[pendingUpload.slot], res.data.brand.version),
            mimeType: res.data.asset.mimeType,
          },
        }));
        toast({ title: "Logo Saved", message: "Uploaded and applied across the platform.", type: "success" });
        setPendingUpload(null);
      } else {
        toast({ title: "Upload Failed", message: res.error || "Failed to upload logo", type: "error" });
      }
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveBackground = async (slot: BrandSlotKey) => {
    const asset = uploadedAssets[slot];
    if (!asset) return;
    setRemovingBgSlot(slot);
    setBgError(null);
    try {
      const res = await apiClient.removeBrandBackground(asset.id);
      if (res.success && res.data) {
        setBgCompare({
          slot,
          originalUrl: resolveBrandAssetUrl(res.data.originalAsset.url, DEFAULT_BRAND_ASSETS[slot], brand.version),
          processedId: res.data.processedAsset.id,
          processedUrl: resolveBrandAssetUrl(res.data.processedAsset.url, DEFAULT_BRAND_ASSETS[slot], brand.version + 1),
        });
      } else {
        const msg = res.error || "Background removal failed. You can upload a transparent PNG/WebP manually.";
        setBgError(msg);
        toast({ title: "Background Removal", message: msg, type: "error" });
      }
    } finally {
      setRemovingBgSlot(null);
    }
  };

  const handleAcceptProcessed = async () => {
    if (!bgCompare) return;
    const res = await apiClient.acceptBrandBackground({
      slot: bgCompare.slot,
      processedAssetId: bgCompare.processedId,
    });
    if (res.success && res.data) {
      setBrandConfig(res.data);
      toast({ title: "Transparent Logo Applied", message: "Updated across all workspaces.", type: "success" });
      setBgCompare(null);
    } else {
      toast({ title: "Error", message: res.error || "Could not apply transparent logo", type: "error" });
    }
  };

  const handleClearSlot = async (slot: BrandSlotKey) => {
    const res = await apiClient.clearBrandSlot(slot);
    if (res.success && res.data) {
      setBrandConfig(res.data);
      toast({ title: "Logo Removed", message: "Reverted slot to default Noxira asset.", type: "info" });
    }
  };

  const [showResetDialog, setShowResetDialog] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  const handleResetAll = () => {
    setResetError(null);
    setShowResetDialog(true);
  };

  const confirmResetAll = async () => {
    if (resetting) return;
    setResetting(true);
    setResetError(null);
    try {
      const res = await apiClient.resetBrandDefaults();
      if (res.success && res.data) {
        setBrandConfig(res.data);
        setAppName(res.data.applicationName);
        setTagline(res.data.applicationTagline);
        setSupportEmail(res.data.supportEmail);
        setUploadedAssets({});
        setBgCompare(null);
        await refreshBrand();
        setShowResetDialog(false);
        toast({ title: "Reset Complete", message: "Default Noxira branding restored.", type: "success" });
      } else {
        const errMsg = res.error || "Unable to reset branding defaults.";
        setResetError(errMsg);
        toast({ title: "Reset Failed", message: errMsg, type: "error" });
      }
    } catch (err: any) {
      const errMsg = err?.message || "Unable to reset branding defaults.";
      setResetError(errMsg);
      toast({ title: "Reset Failed", message: errMsg, type: "error" });
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Hidden file input shared by slot cards */}
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        accept={activeSlot ? BRAND_SLOT_LIST.find((s) => s.key === activeSlot)?.accept : "image/*"}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f && activeSlot) handleFileSelected(activeSlot, f);
          e.target.value = "";
        }}
      />

      {/* Brand Identity Text Configuration */}
      <form
        onSubmit={handleSaveText}
        className="bg-white dark:bg-[#161d2e] rounded-xl border border-slate-200 dark:border-[#1e2d45] shadow-sm p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-[#1e2d45]">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Brand Identity &amp; Centralized Naming
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Changes propagate dynamically across sidebars, login portals, and metadata (v{brand.version})
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleResetAll}
            isLoading={resetting}
            className="text-xs"
          >
            <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
            Reset to Default Noxira
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Application Name
            </label>
            <Input value={appName} onChange={(e) => setAppName(e.target.value)} required />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Tagline
            </label>
            <Input value={tagline} onChange={(e) => setTagline(e.target.value)} required />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Support Email
            </label>
            <Input type="email" value={supportEmail} onChange={(e) => setSupportEmail(e.target.value)} required />
          </div>
        </div>

        <div className="flex justify-end">
          <Button type="submit" size="sm" isLoading={savingText}>
            <Save className="w-3.5 h-3.5 mr-1.5" />
            Save Brand Identity
          </Button>
        </div>
      </form>

      {/* Pending Upload Preview Modal / Card */}
      {pendingUpload && (
        <div className="bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                Preview Before Saving — {BRAND_SLOT_LIST.find((s) => s.key === pendingUpload.slot)?.label}
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {pendingUpload.fileName} ({Math.round(pendingUpload.sizeBytes / 1024)} KB)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPendingUpload(null)}
              className="p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="h-24 rounded-lg border border-slate-200 dark:border-slate-700 bg-[linear-gradient(45deg,#f1f5f9_25%,transparent_25%,transparent_75%,#f1f5f9_75%,#f1f5f9),linear-gradient(45deg,#f1f5f9_25%,transparent_25%,transparent_75%,#f1f5f9_75%,#f1f5f9)] bg-[length:16px_16px] bg-[position:0_0,8px_8px] flex items-center justify-center p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={pendingUpload.previewUrl} alt="Upload preview" className="max-h-16 object-contain" />
          </div>

          <div className="flex items-center justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setPendingUpload(null)}>
              Cancel
            </Button>
            <Button type="button" size="sm" onClick={handleConfirmUpload} isLoading={uploading}>
              <Check className="w-3.5 h-3.5 mr-1.5" />
              Save &amp; Apply Logo
            </Button>
          </div>
        </div>
      )}

      {/* Before / After Background Removal Comparison */}
      {bgCompare && (
        <div className="bg-white dark:bg-[#161d2e] border-2 border-blue-500 rounded-xl p-5 space-y-4 shadow-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-blue-600" />
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                Background Removal Preview (Original Preserved)
              </h4>
            </div>
            <button type="button" onClick={() => setBgCompare(null)} className="text-slate-400 hover:text-slate-700">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold text-slate-500 uppercase">Before (Original)</span>
              <div className="h-28 rounded-lg border border-slate-200 dark:border-slate-700 bg-white flex items-center justify-center p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={bgCompare.originalUrl} alt="Original" className="max-h-20 object-contain" />
              </div>
            </div>
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold text-emerald-600 uppercase">After (Transparent PNG)</span>
              <div className="h-28 rounded-lg border border-emerald-300 bg-[linear-gradient(45deg,#e2e8f0_25%,transparent_25%,transparent_75%,#e2e8f0_75%,#e2e8f0),linear-gradient(45deg,#e2e8f0_25%,transparent_25%,transparent_75%,#e2e8f0_75%,#e2e8f0)] bg-[length:16px_16px] bg-[position:0_0,8px_8px] flex items-center justify-center p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={bgCompare.processedUrl} alt="Transparent result" className="max-h-20 object-contain" />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setBgCompare(null)}>
              <X className="w-3.5 h-3.5 mr-1" />
              Reject &amp; Keep Original
            </Button>
            <Button type="button" size="sm" onClick={handleAcceptProcessed}>
              <Check className="w-3.5 h-3.5 mr-1.5" />
              Accept Transparent Logo
            </Button>
          </div>
        </div>
      )}

      {bgError && (
        <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{bgError}</span>
        </div>
      )}

      {/* Logo Slot Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {BRAND_SLOT_LIST.map((slot) => {
          const customUrl = brand[slot.key];
          const resolvedUrl = resolveBrandAssetUrl(customUrl, DEFAULT_BRAND_ASSETS[slot.key], brand.version);
          const uploadedAsset = uploadedAssets[slot.key];
          const canRemoveBg =
            uploadedAsset &&
            uploadedAsset.mimeType !== "image/svg+xml" &&
            !uploadedAsset.mimeType.includes("icon");

          const bgClass =
            slot.previewBg === "dark"
              ? "bg-[#0b1120] border-slate-800"
              : slot.previewBg === "light"
                ? "bg-white border-slate-200"
                : "bg-[linear-gradient(45deg,#f1f5f9_25%,transparent_25%,transparent_75%,#f1f5f9_75%,#f1f5f9),linear-gradient(45deg,#f1f5f9_25%,transparent_25%,transparent_75%,#f1f5f9_75%,#f1f5f9)] bg-[length:14px_14px] bg-[position:0_0,7px_7px] border-slate-200 dark:border-slate-700";

          return (
            <div
              key={slot.key}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverSlot(slot.key);
              }}
              onDragLeave={() => setDragOverSlot(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverSlot(null);
                const file = e.dataTransfer.files?.[0];
                if (file) handleFileSelected(slot.key, file);
              }}
              className={`bg-white dark:bg-[#161d2e] rounded-xl border p-4 space-y-3 transition-all ${
                dragOverSlot === slot.key
                  ? "border-blue-500 ring-2 ring-blue-500/20"
                  : "border-slate-200 dark:border-[#1e2d45]"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">{slot.label}</h4>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                        customUrl
                          ? "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300"
                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                      }`}
                    >
                      {customUrl ? "Custom" : "Default"}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{slot.description}</p>
                </div>
              </div>

              {/* Preview Box */}
              <div className={`h-20 rounded-lg border flex items-center justify-center p-3 ${bgClass}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={resolvedUrl}
                  alt={slot.label}
                  className="max-h-14 max-w-full object-contain"
                />
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveSlot(slot.key);
                    setTimeout(() => fileInputRef.current?.click(), 0);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 px-2.5 py-1.5 rounded-lg bg-blue-50/70 dark:bg-blue-950/40 hover:bg-blue-100/80 transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{customUrl ? "Replace" : "Upload / Drop"}</span>
                </button>

                <div className="flex items-center gap-1.5">
                  {canRemoveBg && (
                    <button
                      type="button"
                      onClick={() => handleRemoveBackground(slot.key)}
                      disabled={removingBgSlot === slot.key}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 px-2.5 py-1.5 rounded-lg transition-colors disabled:opacity-50"
                    >
                      {removingBgSlot === slot.key ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Sparkles className="w-3 h-3" />
                      )}
                      <span>Remove BG</span>
                    </button>
                  )}

                  {customUrl && (
                    <button
                      type="button"
                      onClick={() => handleClearSlot(slot.key)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 px-2 py-1.5 rounded-lg transition-colors"
                      title="Remove custom logo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        isOpen={showResetDialog}
        onClose={() => setShowResetDialog(false)}
        onConfirm={confirmResetAll}
        isLoading={resetting}
        error={resetError}
        variant="warning"
        title="Reset Branding to Default?"
        description="Are you sure you want to reset all custom brand logos and names back to default Noxira branding?"
        consequence="Uploaded custom logos and application name overrides will be cleared across the portal."
        confirmText="Reset Branding"
      />
    </div>
  );
}
