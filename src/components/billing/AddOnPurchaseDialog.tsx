"use client";

import React, { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import type { AddOnDto } from "@/lib/billing-api";
import { formatINR } from "@/lib/utils";

interface AddOnPurchaseDialogProps {
  isOpen: boolean;
  onClose: () => void;
  addOn: AddOnDto | null;
  onConfirm: (addOnKey: string, quantity: number) => Promise<void>;
}

export function AddOnPurchaseDialog({ isOpen, onClose, addOn, onConfirm }: AddOnPurchaseDialogProps) {
  const [quantity, setQuantity] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  if (!addOn) return null;

  const qty = addOn.supportsQuantity ? Math.max(1, quantity) : 1;
  const total = Number(addOn.price) * qty;

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      await onConfirm(addOn.key, qty);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Purchase Add-on: ${addOn.name}`}>
      <div className="space-y-4">
        <p className="text-xs text-slate-600 dark:text-slate-300">{addOn.description}</p>
        <div className="rounded-lg border border-slate-200 dark:border-[#1e2d45] p-3 bg-slate-50 dark:bg-[#0b1120] space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-500">Unit Price</span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {formatINR(Number(addOn.price), false)} / {addOn.billingInterval.toLowerCase()}
            </span>
          </div>
          {addOn.supportsQuantity && (
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500">Quantity</span>
              <Input
                type="number"
                min={1}
                max={addOn.maxQuantity ?? 100}
                value={qty}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                className="w-24 text-right"
              />
            </div>
          )}
          <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-[#1e2d45]">
            <span className="font-semibold text-slate-700 dark:text-slate-200">Subtotal (excl. tax)</span>
            <span className="font-bold text-slate-900 dark:text-white">{formatINR(total, false)}</span>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleConfirm} disabled={submitting}>
            {submitting ? "Initiating..." : "Proceed to Payment"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
