"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AI_TOOLS, RAZORPAY_PLANS, toolIds, planIds, ownsPlan, type Access, type Usage, type RazorpayPlanId } from "@/lib/payments/razorpay-plans";
import { ArrowRight, Check, ClipboardList, Crown, FileText, IdCard, Loader2, LockKeyhole, MessagesSquare, X } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, handleError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export type PlanId = RazorpayPlanId;

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (response: {
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
  }) => void;
  prefill?: {
    name?: string;
    email?: string;
  };
  theme?: {
    color?: string;
  };
  modal?: {
    ondismiss?: () => void;
  };
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => {
      open: () => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function RazorpayModal({
  isOpen,
  status,
  initialPlan = "combo",
  onClose,
  onSuccess,
}: {
  isOpen: boolean;
  status: Access & Usage;
  initialPlan?: PlanId;
  onClose: () => void;
  onSuccess: (planId: PlanId) => void;
}) {
  const [checking, setChecking] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<PlanId>(initialPlan);
  const [loadingPlan, setLoadingPlan] = useState<PlanId | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setSelectedPlan(initialPlan);
    }
  }, [isOpen, initialPlan]);

  if (!mounted || !isOpen) return null;

  const checkPayment = async () => {
    setChecking(true);
    try {
      const access = await apiFetch<Access>("/api/payments/razorpay/sync-status", { method: "POST" });
      const restored = planIds.find(id => ownsPlan(access, id) && !ownsPlan(status, id));
      if (restored) {
        onSuccess(restored);
        onClose();
        toast.success("Your lifetime access has been restored.");
      } else {
        toast.info("No new payment confirmed. If you were charged, check again later before paying again.");
      }
    } catch (err) {
      handleError(err, "Could not check payment status");
    } finally {
      setChecking(false);
    }
  };

  const handlePay = async (planId: PlanId) => {
    if (checking || loadingPlan || ownsPlan(status, planId)) return;
    setLoadingPlan(planId);
    try {
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded || !window.Razorpay) {
        toast.error("Failed to load Razorpay payment gateway. Please check your internet connection.");
        setLoadingPlan(null);
        return;
      }

      const orderData = await apiFetch<{
        orderId: string;
        amount: number;
        currency: string;
        keyId: string;
      }>("/api/payments/razorpay/create-order", {
        method: "POST",
        body: JSON.stringify({ planId }),
      });

      const options: RazorpayOptions = {
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "StudySpark AI",
        description: RAZORPAY_PLANS[planId].name,
        order_id: orderData.orderId,
        theme: {
          color: "#8b5cf6",
        },
        handler: async (response) => {
          try {
            toast.loading("Verifying payment...", { id: "razorpay-verify" });
            const verifyData = await apiFetch<{ success: boolean }>(
              "/api/payments/razorpay/verify-payment",
              {
                method: "POST",
                body: JSON.stringify({
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                  planId,
                }),
              }
            );

            if (verifyData.success) {
              toast.success("Payment successful! Premium features unlocked.", {
                id: "razorpay-verify",
              });
              onSuccess(planId);
              onClose();
            }
          } catch {
            toast.error("Payment not confirmed. Use Check payment before paying again.", { id: "razorpay-verify" });
          } finally {
            setLoadingPlan(null);
          }
        },
        modal: {
          ondismiss: () => {
            setLoadingPlan(null);
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (error) {
      handleError(error, "Could not initiate payment");
      setLoadingPlan(null);
    }
  };

  const selected = RAZORPAY_PLANS[selectedPlan];
  const busy = checking || !!loadingPlan;
  const bundle = selectedPlan === "combo";
  const icons = { exam_10q: ClipboardList, resume: IdCard, doubts: MessagesSquare, pdf: FileText };
  const regular = toolIds.reduce((total, id) => total + RAZORPAY_PLANS[id].amountPaise, 0) / 100;
  const price = RAZORPAY_PLANS.combo.amountPaise / 100;

  return createPortal(
    <div className="fixed inset-0 z-[99999] grid place-items-center bg-black/65 p-3 backdrop-blur-sm">
      <section role="dialog" aria-modal="true" aria-labelledby="upgrade-title"
        onKeyDown={e => { if (e.key === "Escape" && !busy) onClose(); }}
        className="flex max-h-[94dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-border bg-background text-foreground shadow-2xl">
        <div className="min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6">
          <header className="mb-5 flex items-start justify-between gap-2">
            <div>
              <h2 id="upgrade-title" className="text-xl font-semibold tracking-tight sm:text-2xl">Unlock AI tools</h2>
              <p className="mt-1 text-sm text-muted-foreground">One payment for lifetime access. No renewals.</p>
            </div>
            <button type="button" autoFocus disabled={busy} onClick={onClose} aria-label="Close plans"
              className="grid size-8 shrink-0 place-items-center rounded-full border border-border text-muted-foreground hover:bg-muted hover:text-foreground">
              <X className="size-4" />
            </button>
          </header>

          <button type="button" disabled={busy || ownsPlan(status, "combo")} aria-pressed={bundle}
            onClick={() => setSelectedPlan("combo")}
            className={cn("relative isolate flex w-full items-center justify-between gap-2 overflow-hidden rounded-2xl border bg-[#16161e] p-4 text-left text-white transition-colors sm:p-5",
              bundle ? "border-[#eac986] ring-1 ring-inset ring-[#eac986]" : "border-[#605039] hover:border-[#daba80]")}>
            <svg aria-hidden="true" viewBox="0 0 300 120" className="pointer-events-none absolute inset-y-0 right-0 -z-10 h-full w-auto text-[#edca8a]/20" fill="none" stroke="currentColor" strokeWidth=".65">
              {Array.from({ length: 23 }, (_, i) => (
                <ellipse key={i} cx="236" cy="124" rx="168" ry="57" transform={`rotate(${-65 + i * 3} 236 124)`} />
              ))}
            </svg>
            <span>
              <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#edca8a]">
                <Crown className="size-4" strokeWidth={1.6} aria-hidden="true" /> All-access pass
              </span>
              <span className="mt-2 block text-base font-semibold tracking-tight sm:text-lg">{RAZORPAY_PLANS.combo.name}</span>
              <span className="block text-xs text-slate-300">₹{regular} separately</span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1">
              <span className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
                {bundle && <Check className="size-5 rounded-full bg-[#edca8a] p-1 text-black" strokeWidth={3} />}
                ₹{price}
              </span>
              <span className="rounded-md bg-[#f5dca8] px-2 py-1 text-[11px] font-semibold leading-none text-[#392812]">Save ₹{regular - price}</span>
            </span>
          </button>

          <h3 className="mb-2 mt-5 text-xs font-medium text-muted-foreground">Or choose one tool</h3>
          <div className="space-y-1">
            {toolIds.map(id => {
              const tool = AI_TOOLS[id];
              const Icon = icons[id];
              const owned = ownsPlan(status, id);
              const active = id === selectedPlan;
              const left = Math.max(0, tool.limit - status[tool.used]);
              return (
                <button key={id} type="button" aria-pressed={active} disabled={owned || busy}
                  onClick={() => setSelectedPlan(id)}
                  className={cn("flex w-full items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors sm:gap-3 sm:px-3",
                    active ? "border-primary/70 bg-primary/10" : "border-transparent enabled:hover:bg-muted")}>
                  <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg border border-border bg-muted/50 sm:size-9",
                    active ? "text-foreground" : "text-muted-foreground")}>
                    <Icon className="size-4" strokeWidth={1.65} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{tool.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {owned ? "Lifetime access" : left + " of " + tool.limit + " free uses left"}
                    </span>
                  </span>
                  <span className="text-sm font-semibold tabular-nums">{owned ? "Owned" : "₹" + RAZORPAY_PLANS[id].amountPaise / 100}</span>
                  <span aria-hidden="true" className={cn("grid size-4 shrink-0 place-items-center rounded-full border",
                    active ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/45")}>
                    {(active || owned) && <Check className="size-3" strokeWidth={3} />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <footer className="shrink-0 border-t border-border bg-muted/20 px-4 py-4 sm:px-6">
          <p aria-live="polite" className="mb-3 text-center text-xs text-muted-foreground">{selected.description}</p>
          <Button type="button" className="h-11 w-full rounded-xl font-semibold" disabled={busy || ownsPlan(status, selectedPlan)} onClick={() => void handlePay(selectedPlan)}>
            {loadingPlan ? <><Loader2 className="size-4 animate-spin" /> Processing…</> :
              <>Pay ₹{selected.amountPaise / 100} once <ArrowRight className="size-4" aria-hidden="true" /></>}
          </Button>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1"><LockKeyhole className="size-3" aria-hidden="true" /> Razorpay checkout</span>
            <button type="button" disabled={busy} onClick={() => void checkPayment()} className="underline underline-offset-4 hover:text-foreground">
              {checking ? "Checking payments…" : "Check payment"}
            </button>
          </div>
        </footer>
      </section>
    </div>,
    document.body
  );
}
