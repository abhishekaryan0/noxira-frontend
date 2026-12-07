"use client";

import React, { useState } from "react";
import { useBrand } from "@/lib/brand-context";
import { DEFAULT_BRAND_ASSETS, resolveBrandAssetUrl } from "@/lib/brand-config";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  variant?: "auto" | "light" | "dark" | "icon" | "login";
  size?: "sm" | "md" | "lg";
  className?: string;
  showSubtext?: boolean;
  subtext?: string;
}

export function BrandLogo({
  variant = "auto",
  size = "md",
  className,
  showSubtext = false,
  subtext,
}: BrandLogoProps) {
  const { brand } = useBrand();
  const [imgError, setImgError] = useState(false);

  const heightClass =
    variant === "icon"
      ? size === "sm"
        ? "h-7 w-7"
        : size === "lg"
          ? "h-10 w-10"
          : "h-8 w-8"
      : size === "sm"
        ? "h-6 max-w-[145px]"
        : size === "lg"
          ? "h-10 max-w-[210px]"
          : "h-8 max-w-[180px]";

  const lightSrc = resolveBrandAssetUrl(
    variant === "login"
      ? brand.loginLogo || brand.applicationLogoLight || brand.applicationLogo
      : brand.applicationLogoLight || brand.applicationLogo,
    DEFAULT_BRAND_ASSETS.applicationLogoLight,
    brand.version,
  );

  const darkSrc = resolveBrandAssetUrl(
    brand.applicationLogoDark || brand.applicationLogo,
    DEFAULT_BRAND_ASSETS.applicationLogoDark,
    brand.version,
  );

  const iconSrc = resolveBrandAssetUrl(
    brand.applicationIcon,
    DEFAULT_BRAND_ASSETS.applicationIcon,
    brand.version,
  );

  if (imgError) {
    return (
      <div className={cn("inline-flex items-center gap-2", className)}>
        <span className="w-8 h-8 rounded-lg bg-blue-600 text-white font-black text-sm flex items-center justify-center shrink-0">
          {brand.applicationName.slice(0, 1).toUpperCase()}
        </span>
        {variant !== "icon" && (
          <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white">
            {brand.applicationName}
          </span>
        )}
      </div>
    );
  }

  if (variant === "icon") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={iconSrc}
        alt={brand.applicationName}
        onError={() => setImgError(true)}
        className={cn("object-contain select-none shrink-0", heightClass, className)}
      />
    );
  }

  return (
    <div className={cn("inline-flex flex-col", className)}>
      {variant === "auto" ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightSrc}
            alt={brand.applicationName}
            onError={() => setImgError(true)}
            className={cn("object-contain object-left select-none dark:hidden", heightClass)}
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={darkSrc}
            alt={brand.applicationName}
            onError={() => setImgError(true)}
            className={cn("object-contain object-left select-none hidden dark:block", heightClass)}
          />
        </>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={variant === "dark" ? darkSrc : lightSrc}
          alt={brand.applicationName}
          onError={() => setImgError(true)}
          className={cn("object-contain object-left select-none", heightClass)}
        />
      )}
      {showSubtext && (
        <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 tracking-wide mt-0.5">
          {subtext || brand.applicationTagline}
        </span>
      )}
    </div>
  );
}
