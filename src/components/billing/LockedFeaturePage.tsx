"use client";

import React from "react";
import { LockedFeatureCard } from "./LockedFeatureCard";

interface LockedFeaturePageProps {
  title: string;
  description: string;
  requiredPlan?: string | null;
  benefits?: string[];
}

export function LockedFeaturePage(props: LockedFeaturePageProps) {
  return (
    <div className="max-w-xl mx-auto py-10 px-4">
      <LockedFeatureCard {...props} />
    </div>
  );
}
