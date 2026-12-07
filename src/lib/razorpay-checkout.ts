import { billingApi } from "./billing-api";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, any>) => {
      open: () => void;
      on: (event: string, cb: (resp: any) => void) => void;
    };
  }
}

let scriptLoadPromise: Promise<boolean> | null = null;

export function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (scriptLoadPromise) return scriptLoadPromise;

  scriptLoadPromise = new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener("error", () => {
        scriptLoadPromise = null;
        resolve(false);
      });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => {
      scriptLoadPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return scriptLoadPromise;
}

export interface CreateOrderResponse {
  requiresPayment: boolean;
  purpose: string;
  paymentId: string | null;
  orderId: string | null;
  amountPaise: number;
  currency: string;
  keyId: string | null;
  configured: boolean;
  invoice?: {
    id: string;
    invoiceNumber: string;
    subtotal: number;
    gst: number;
    totalAmount: number;
  } | null;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
}

export interface CheckoutOutcome {
  status: "verified" | "no_payment_required" | "dismissed" | "failed" | "error";
  error?: string;
  verificationData?: any;
}

export async function runRazorpayCheckout(
  order: CreateOrderResponse,
  meta: { description: string },
): Promise<CheckoutOutcome> {
  if (!order.requiresPayment) {
    return { status: "no_payment_required" };
  }

  const keyId = order.keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "";
  if (!keyId || !order.orderId || order.orderId.startsWith("order_unconfigured_")) {
    return {
      status: "error",
      error: "Razorpay gateway credentials are not configured.",
    };
  }

  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) {
    return {
      status: "error",
      error: "Unable to load Razorpay Checkout script. Check your network connection and retry.",
    };
  }

  return new Promise<CheckoutOutcome>((resolve) => {
    let settled = false;
    const finish = (outcome: CheckoutOutcome) => {
      if (!settled) {
        settled = true;
        resolve(outcome);
      }
    };

    const rzp = new window.Razorpay!({
      key: keyId,
      amount: order.amountPaise,
      currency: order.currency || "INR",
      name: "Noxira",
      description: meta.description,
      order_id: order.orderId,
      prefill: order.prefill || {},
      theme: { color: "#2563EB" },
      handler: async (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        try {
          const verifyRes = await billingApi.verifyRazorpayPayment({
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
            paymentId: order.paymentId || undefined,
          });
          if (!verifyRes.success) {
            finish({
              status: "failed",
              error: verifyRes.error || "Payment signature verification failed.",
            });
            return;
          }
          finish({ status: "verified", verificationData: verifyRes.data });
        } catch (err: any) {
          finish({
            status: "failed",
            error: err?.message || "Payment verification failed.",
          });
        }
      },
      modal: {
        ondismiss: () => {
          finish({ status: "dismissed" });
        },
      },
    });

    rzp.on("payment.failed", (resp: any) => {
      finish({
        status: "failed",
        error: resp?.error?.description || "Payment failed at Razorpay.",
      });
    });

    rzp.open();
  });
}
