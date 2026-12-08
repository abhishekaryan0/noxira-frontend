"use client";

import React, { ReactNode, useEffect, useId, useRef } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
} from "lucide-react";

export type ConfirmDialogVariant = "destructive" | "warning" | "primary" | "default" | "info";

export interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm?: () => void | Promise<void>;
  title: string;
  description: ReactNode;
  consequence?: ReactNode;
  confirmText?: string;
  cancelText?: string;
  variant?: ConfirmDialogVariant;
  icon?: ReactNode;
  isLoading?: boolean;
  error?: string | null;
  children?: ReactNode;
}

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  consequence,
  confirmText = "Confirm",
  cancelText = "Cancel",
  variant = "primary",
  icon,
  isLoading = false,
  error = null,
  children,
}: ConfirmDialogProps) {
  const titleId = useId();
  const descId = useId();
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const t = setTimeout(() => cancelBtnRef.current?.focus(), 0);
    return () => {
      clearTimeout(t);
      previousFocusRef.current?.focus?.();
    };
  }, [isOpen]);

  const iconWrapClass =
    variant === "destructive"
      ? "bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400"
      : variant === "warning"
      ? "bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400"
      : "bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400";

  const consequenceBoxClass =
    variant === "destructive"
      ? "bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/50 text-rose-900 dark:text-rose-200"
      : variant === "warning"
      ? "bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/50 text-amber-900 dark:text-amber-200"
      : "bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300";

  const defaultIcon =
    variant === "destructive" ? (
      <AlertTriangle className="w-5 h-5" />
    ) : variant === "warning" ? (
      <AlertCircle className="w-5 h-5" />
    ) : variant === "info" ? (
      <Info className="w-5 h-5" />
    ) : (
      <CheckCircle2 className="w-5 h-5" />
    );

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!isLoading) onClose();
      }}
      size="sm"
    >
      <div role="alertdialog" aria-labelledby={titleId} aria-describedby={descId}>
        <div className="flex items-start gap-3.5">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${iconWrapClass}`}>
            {icon || defaultIcon}
          </div>
          <div className="flex-1 min-w-0">
            <h4 id={titleId} className="text-sm font-semibold text-slate-900 dark:text-white">
              {title}
            </h4>
            <div id={descId} className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
              {description}
            </div>
          </div>
        </div>

        {consequence && (
          <div className={`mt-4 rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed ${consequenceBoxClass}`}>
            {consequence}
          </div>
        )}

        {children && <div className="mt-4">{children}</div>}

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-2.5">
          {variant !== "info" && (
            <Button
              ref={cancelBtnRef}
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isLoading}
            >
              {cancelText}
            </Button>
          )}
          {variant === "info" ? (
            <Button ref={cancelBtnRef} type="button" variant="primary" size="sm" onClick={onClose}>
              {confirmText === "Confirm" ? "Close" : confirmText}
            </Button>
          ) : (
            <Button
              type="button"
              variant={variant === "destructive" ? "destructive" : "primary"}
              size="sm"
              onClick={onConfirm}
              isLoading={isLoading}
              disabled={isLoading}
              className={
                variant === "warning"
                  ? "bg-amber-600 hover:bg-amber-700 text-white focus-visible:ring-amber-500"
                  : ""
              }
            >
              {confirmText}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
