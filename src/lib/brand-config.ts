import { API_BASE_URL } from "./api-client";

export type BrandSlotKey =
  | "applicationLogo"
  | "applicationLogoLight"
  | "applicationLogoDark"
  | "applicationIcon"
  | "favicon"
  | "loginLogo"
  | "appIcon";

export interface BrandConfig {
  applicationName: string;
  applicationTagline: string;
  supportEmail: string;
  applicationLogo: string | null;
  applicationLogoLight: string | null;
  applicationLogoDark: string | null;
  applicationIcon: string | null;
  favicon: string | null;
  loginLogo: string | null;
  appIcon: string | null;
  version: number;
  updatedAt: string;
}

export const DEFAULT_BRAND_ASSETS: Record<BrandSlotKey, string> = {
  applicationLogo: "/brand/noxira-logo.png",
  applicationLogoLight: "/brand/noxira-logo-light.png",
  applicationLogoDark: "/brand/noxira-logo-dark.png",
  applicationIcon: "/brand/noxira-icon.png",
  favicon: "/brand/favicon.png",
  loginLogo: "/brand/noxira-logo.png",
  appIcon: "/brand/noxira-icon-512.png",
};

export const DEFAULT_BRAND_CONFIG: BrandConfig = {
  applicationName: "Noxira",
  applicationTagline: "Powering Business Communication",
  supportEmail: "support@noxira.in",
  applicationLogo: null,
  applicationLogoLight: null,
  applicationLogoDark: null,
  applicationIcon: null,
  favicon: null,
  loginLogo: null,
  appIcon: null,
  version: 1,
  updatedAt: new Date(0).toISOString(),
};

function getBackendOrigin(): string {
  return API_BASE_URL.replace(/\/api\/v1\/?$/, "");
}

/**
 * Resolves a custom uploaded backend asset URL or falls back to the default static Noxira asset,
 * appending a version query parameter for reliable cache busting.
 */
export function resolveBrandAssetUrl(
  customUrl: string | null | undefined,
  fallbackUrl: string,
  version: number = 1,
): string {
  const cacheBust = `v=${version}.3`;
  const raw = customUrl?.trim();
  if (!raw) {
    return `${fallbackUrl}?${cacheBust}`;
  }
  if (raw.startsWith("http://") || raw.startsWith("https://") || raw.startsWith("data:")) {
    return raw.startsWith("data:") ? raw : `${raw}${raw.includes("?") ? "&" : "?"}${cacheBust}`;
  }
  if (raw.startsWith("/api/")) {
    return `${getBackendOrigin()}${raw}?${cacheBust}`;
  }
  return `${raw}?${cacheBust}`;
}
