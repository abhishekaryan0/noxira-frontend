"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { apiClient } from "./api-client";
import {
  BrandConfig,
  DEFAULT_BRAND_ASSETS,
  DEFAULT_BRAND_CONFIG,
  resolveBrandAssetUrl,
} from "./brand-config";

const BRAND_CACHE_KEY = "noxira_brand_cache";

interface BrandContextValue {
  brand: BrandConfig;
  isLoaded: boolean;
  refreshBrand: () => Promise<void>;
  setBrandConfig: (next: BrandConfig) => void;
}

const BrandContext = createContext<BrandContextValue>({
  brand: DEFAULT_BRAND_CONFIG,
  isLoaded: false,
  refreshBrand: async () => {},
  setBrandConfig: () => {},
});

export function BrandProvider({ children }: { children: React.ReactNode }) {
  const [brand, setBrand] = useState<BrandConfig>(DEFAULT_BRAND_CONFIG);
  const [isLoaded, setIsLoaded] = useState(false);

  const applyAndCache = useCallback((next: BrandConfig) => {
    setBrand(next);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(BRAND_CACHE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
    }
  }, []);

  const refreshBrand = useCallback(async () => {
    try {
      const res = await apiClient.getBrandConfig();
      if (res.success && res.data) {
        applyAndCache(res.data);
      }
    } catch {
      // Keep cached or default Noxira config
    } finally {
      setIsLoaded(true);
    }
  }, [applyAndCache]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const cached = localStorage.getItem(BRAND_CACHE_KEY);
        if (cached) {
          setBrand(JSON.parse(cached));
        }
      } catch {
        // ignore invalid cache
      }
    }
    refreshBrand();
  }, [refreshBrand]);

  // Dynamically update favicon & apple-touch-icon whenever brand assets/version change
  useEffect(() => {
    if (typeof document === "undefined") return;
    const faviconUrl = resolveBrandAssetUrl(
      brand.favicon,
      DEFAULT_BRAND_ASSETS.favicon,
      brand.version,
    );
    const appIconUrl = resolveBrandAssetUrl(
      brand.appIcon || brand.applicationIcon,
      DEFAULT_BRAND_ASSETS.appIcon,
      brand.version,
    );

    const updateLink = (rel: string, href: string) => {
      let link = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
      if (!link) {
        link = document.createElement("link");
        link.rel = rel;
        document.head.appendChild(link);
      }
      link.href = href;
    };

    updateLink("icon", faviconUrl);
    updateLink("shortcut icon", faviconUrl);
    updateLink("apple-touch-icon", appIconUrl);
  }, [brand.favicon, brand.appIcon, brand.applicationIcon, brand.version]);

  return (
    <BrandContext.Provider
      value={{
        brand,
        isLoaded,
        refreshBrand,
        setBrandConfig: applyAndCache,
      }}
    >
      {children}
    </BrandContext.Provider>
  );
}

export function useBrand() {
  return useContext(BrandContext);
}
