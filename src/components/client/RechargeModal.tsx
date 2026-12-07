"use client";

import React, { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useAppStore } from "@/lib/store";
import { billingApi } from "@/lib/billing-api";
import { runRazorpayCheckout } from "@/lib/razorpay-checkout";
import { useToast } from "@/components/ui/ToastContext";
import { formatINR } from "@/lib/utils";
import { QrCode, CreditCard, Building2, Smartphone, ShieldCheck, Check } from "lucide-react";

interface RechargeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function RechargeModal({ isOpen, onClose, onSuccess }: RechargeModalProps) {
  const { refreshFromDatabase } = useAppStore();
  const { toast } = useToast();

  const presets = [499, 999, 1999, 4999];
  const [selectedAmount, setSelectedAmount] = useState<number>(999);
  const [customAmount, setCustomAmount] = useState<string>("");
  const [isCustom, setIsCustom] = useState<boolean>(false);
  const [method, setMethod] = useState<"UPI" | "Net Banking" | "Credit Card" | "Debit Card">("UPI");
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [quote, setQuote] = useState<any>(null);

  const amountToCharge = isCustom ? parseFloat(customAmount) || 0 : selectedAmount;

  React.useEffect(() => {
    if (!isOpen || amountToCharge < 100) {
      setQuote(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      billingApi
        .getPaymentQuote({ purpose: "WALLET_RECHARGE", amount: amountToCharge })
        .then((res) => {
          if (!cancelled && res.success && res.data) {
            setQuote(res.data);
          }
        })
        .catch(() => {
          if (!cancelled) setQuote(null);
        });
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, amountToCharge]);

  const gstAmount = quote ? Number(quote.taxAmount || 0) : 0;
  const totalPayable = quote ? Number(quote.totalPayable || amountToCharge) : amountToCharge;

  const handlePay = async () => {
    if (amountToCharge < 100) {
      toast({
        title: "Minimum Recharge",
        message: "Minimum recharge amount is ₹100",
        type: "error",
      });
      return;
    }

    setIsProcessing(true);
    try {
      const res = await billingApi.createPaymentOrder({
        purpose: "WALLET_RECHARGE",
        amount: amountToCharge,
      });
      if (!res.success || !res.data) {
        toast({
          title: "Order Creation Failed",
          message: res.error || "Unable to initiate wallet recharge.",
          type: "error",
        });
        return;
      }

      const outcome = await runRazorpayCheckout(res.data, {
        description: `Messaging Wallet Recharge (${formatINR(amountToCharge)})`,
      });
      if (outcome.status === "verified") {
        await refreshFromDatabase();
        onClose();
        toast({
          title: "Wallet Recharged",
          message: `${formatINR(amountToCharge)} credited to your Messaging Wallet.`,
          type: "success",
        });
        if (onSuccess) onSuccess();
      } else if (outcome.status === "dismissed") {
        toast({
          title: "Checkout Closed",
          message: "Payment was not completed.",
          type: "info",
        });
      } else {
        toast({
          title: "Payment Failed",
          message: outcome.error || "Wallet recharge could not be verified.",
          type: "error",
        });
      }
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      title="Recharge Prepaid Wallet"
      description="Instant recharge for sending SMS and WhatsApp campaigns"
    >
      <div className="space-y-4">
        {/* Preset Amounts */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Select Recharge Pack
          </label>
          <div className="grid grid-cols-4 gap-2">
            {presets.map((amt) => {
              const active = !isCustom && selectedAmount === amt;
              return (
                <button
                  key={amt}
                  type="button"
                  onClick={() => {
                    setIsCustom(false);
                    setSelectedAmount(amt);
                  }}
                  className={`py-2 px-2 rounded-lg border text-xs font-semibold flex flex-col items-center justify-center transition-all cursor-pointer ${
                    active
                      ? "border-slate-900 bg-slate-900 text-white dark:border-blue-500 dark:bg-blue-600 shadow-sm"
                      : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700"
                  }`}
                >
                  <span>₹{amt}</span>
                  <span className={`text-[10px] font-normal ${active ? "text-slate-300" : "text-slate-500 dark:text-slate-400"}`}>
                    Popular
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Custom amount */}
        <div>
          <button
            type="button"
            onClick={() => setIsCustom(true)}
            className={`text-xs font-medium underline mb-1.5 inline-block ${
              isCustom ? "text-slate-900 dark:text-white font-semibold" : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            Or enter custom amount
          </button>
          {isCustom && (
            <Input
              type="number"
              placeholder="Enter amount (min ₹100)"
              value={customAmount}
              onChange={(e) => setCustomAmount(e.target.value)}
              leftIcon={<span className="text-slate-500 font-semibold text-xs">₹</span>}
            />
          )}
        </div>

        {/* Payment Methods */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Payment Method (Instant Demo)
          </label>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => setMethod("UPI")}
              className={`p-3 rounded-lg border flex items-center gap-2.5 transition-all text-left cursor-pointer ${
                method === "UPI"
                  ? "border-slate-900 bg-slate-50 font-semibold text-slate-900 ring-1 ring-slate-900 dark:border-blue-500 dark:bg-blue-950/40 dark:text-white dark:ring-blue-500"
                  : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
              }`}
            >
              <Smartphone className="w-4 h-4 text-emerald-600 shrink-0" />
              <div className="flex-1">
                <div>UPI / QR Code</div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">GPay, PhonePe, Paytm</div>
              </div>
              {method === "UPI" && <Check className="w-3.5 h-3.5 text-slate-900 dark:text-blue-400" />}
            </button>

            <button
              type="button"
              onClick={() => setMethod("Net Banking")}
              className={`p-3 rounded-lg border flex items-center gap-2.5 transition-all text-left cursor-pointer ${
                method === "Net Banking"
                  ? "border-slate-900 bg-slate-50 font-semibold text-slate-900 ring-1 ring-slate-900 dark:border-blue-500 dark:bg-blue-950/40 dark:text-white dark:ring-blue-500"
                  : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
              }`}
            >
              <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
              <div className="flex-1">
                <div>Net Banking</div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">SBI, HDFC, ICICI</div>
              </div>
              {method === "Net Banking" && <Check className="w-3.5 h-3.5 text-slate-900 dark:text-blue-400" />}
            </button>

            <button
              type="button"
              onClick={() => setMethod("Credit Card")}
              className={`p-3 rounded-lg border flex items-center gap-2.5 transition-all text-left cursor-pointer ${
                method === "Credit Card"
                  ? "border-slate-900 bg-slate-50 font-semibold text-slate-900 ring-1 ring-slate-900 dark:border-blue-500 dark:bg-blue-950/40 dark:text-white dark:ring-blue-500"
                  : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
              }`}
            >
              <CreditCard className="w-4 h-4 text-indigo-600 shrink-0" />
              <div className="flex-1">
                <div>Credit Card</div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">Visa, Mastercard, RuPay</div>
              </div>
              {method === "Credit Card" && <Check className="w-3.5 h-3.5 text-slate-900 dark:text-blue-400" />}
            </button>

            <button
              type="button"
              onClick={() => setMethod("Debit Card")}
              className={`p-3 rounded-lg border flex items-center gap-2.5 transition-all text-left cursor-pointer ${
                method === "Debit Card"
                  ? "border-slate-900 bg-slate-50 font-semibold text-slate-900 ring-1 ring-slate-900 dark:border-blue-500 dark:bg-blue-950/40 dark:text-white dark:ring-blue-500"
                  : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
              }`}
            >
              <CreditCard className="w-4 h-4 text-amber-600 shrink-0" />
              <div className="flex-1">
                <div>Debit Card</div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 font-normal">All Indian Banks</div>
              </div>
              {method === "Debit Card" && <Check className="w-3.5 h-3.5 text-slate-900 dark:text-blue-400" />}
            </button>
          </div>
        </div>

        {/* GST & Total Breakdown Box */}
        <div className="bg-slate-50 dark:bg-slate-800/90 rounded-lg p-3.5 border border-slate-200 dark:border-slate-700 text-xs space-y-1.5">
          <div className="flex justify-between text-slate-600 dark:text-slate-400">
            <span>Base Recharge Amount:</span>
            <span>{formatINR(amountToCharge)}</span>
          </div>
          <div className="flex justify-between text-slate-600 dark:text-slate-400">
            <span>GST (18% - CGST 9% + SGST 9%):</span>
            <span>{formatINR(gstAmount)}</span>
          </div>
          <div className="border-t border-slate-200 dark:border-slate-700 pt-1.5 flex justify-between font-bold text-slate-900 dark:text-white text-sm">
            <span>Total Payable:</span>
            <span>{formatINR(totalPayable)}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>Demo checkout: Instantly updates your wallet balance and generates GST invoice.</span>
        </div>

        <Button
          onClick={handlePay}
          isLoading={isProcessing}
          className="w-full bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white font-semibold h-10 mt-2"
        >
          Pay {formatINR(totalPayable)} & Add to Wallet
        </Button>
      </div>
    </Modal>
  );
}
