"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/lib/auth-context";
import { hasPermission } from "@/lib/rbac";

interface PlanLimitReachedDialogProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  message: string;
  currentUsage?: number;
  limit?: number | null;
}

export function PlanLimitReachedDialog({
  isOpen,
  onClose,
  title = "Plan Allowance Reached",
  message,
  currentUsage,
  limit,
}: PlanLimitReachedDialogProps) {
  const { user } = useAuth();
  const canManageBilling = hasPermission(user, "billing.manage");

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title}>
      <div className="space-y-4 text-xs">
        <div className="flex items-start gap-3 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-amber-800 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium leading-relaxed">{message}</p>
            {typeof currentUsage === "number" && typeof limit === "number" && (
              <p className="mt-1 font-semibold">
                Current usage: {currentUsage} / {limit}
              </p>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
          {canManageBilling && (
            <Link
              href="/subscription"
              onClick={onClose}
              className="inline-flex items-center px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 transition-colors"
            >
              Upgrade Plan or Buy Add-on
            </Link>
          )}
        </div>
      </div>
    </Modal>
  );
}
