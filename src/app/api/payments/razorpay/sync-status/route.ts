import { settle } from "@/lib/payments/settle";
import { NextRequest, NextResponse } from "next/server";
import Razorpay from "razorpay";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  purchasedAccess,
  isRazorpayPlanId,
  type RazorpayPlanId,
} from "@/lib/payments/razorpay-plans";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rawKeyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID || "";
    const rawKeySecret = process.env.RAZORPAY_KEY_SECRET || "";
    const keyId = rawKeyId.trim();
    const keySecret = rawKeySecret.trim();

    if (!keyId || !keySecret) {
      return NextResponse.json({ error: "Razorpay credentials not configured" }, { status: 500 });
    }

    const RazorpayClass = (typeof Razorpay === "function" ? Razorpay : (Razorpay as any).default) || Razorpay;
    const razorpay = new RazorpayClass({ key_id: keyId, key_secret: keySecret });

    let newlyUnlocked = false;
    let unlockedPlan = "";

    // Recover from this user's own payment records only (never other customers' payments or the
    // payer-typed email). "paid" rows whose unlock write failed are re-applied; "created" rows are
    // checked against Razorpay for a captured payment that covers the plan price.
    const userPayments = await db.payment.findMany({
      where: { userId: user.id, status: { in: ["created", "paid"] } },
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    for (const record of userPayments) {
      if (!isRazorpayPlanId(record.planId)) continue;
      const planId: RazorpayPlanId = record.planId;

      if (record.status === "paid") {
        const flags = purchasedAccess(planId, record.amount, record.currency);
        await db.profile.upsert({ where: { userId: user.id }, create: { userId: user.id, ...flags }, update: flags });
        newlyUnlocked = true;
        unlockedPlan = planId;
        continue;
      }

      const id = record.razorpayOrderId;
      if (id.startsWith("plink_")) {
        const link = await razorpay.paymentLink.fetch(id).catch(() => null);
        if (link?.status !== "paid" || !link.payments?.[0]?.payment_id) continue;
        const receipt = await razorpay.payments.fetch(link.payments[0].payment_id);
        if (!await settle(id, { ...receipt, order_id: id })) continue;
      } else {
        const payments = await razorpay.orders.fetchPayments(id).catch(() => null);
        const captured = payments?.items?.find((p: {status: string}) => p.status === "captured");
        if (!captured || !await settle(id, captured)) continue;
      }
      newlyUnlocked = true;
      unlockedPlan = planId;
    }

    // Return the fresh profile status
    const currentProfile = await db.profile.findUnique({
      where: { userId: user.id },
    });

    return NextResponse.json({
      success: true,
      synced: newlyUnlocked,
      planId: unlockedPlan,
      hasUnlockedTenQuestions: currentProfile?.hasUnlockedTenQuestions ?? false,
      hasUnlockedPdf: !!currentProfile?.hasUnlockedPdf,
      hasUnlockedDoubts: !!currentProfile?.hasUnlockedDoubts,
      hasUnlockedResume: currentProfile?.hasUnlockedResume ?? false,
    });
  } catch (error) {
    console.error("[Razorpay Sync] error:", error);
    const message = error instanceof Error ? error.message : "Sync failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
