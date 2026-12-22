import { settle } from "@/lib/payments/settle";
import Razorpay from "razorpay";
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { isRazorpayPlanId } from "@/lib/payments/razorpay-plans";

export const runtime = "nodejs";

function signaturesMatch(generatedSignature: string, receivedSignature: string) {
  const generated = Buffer.from(generatedSignature, "hex");
  const received = Buffer.from(receivedSignature, "hex");

  return generated.length === received.length && crypto.timingSafeEqual(generated, received);
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body || {};

    if (![razorpay_order_id, razorpay_payment_id, razorpay_signature].every(value => typeof value === "string" && value.length > 0)) {
      return NextResponse.json(
        { error: "Missing required payment parameters" },
        { status: 400 }
      );
    }

    const rawSecret = process.env.RAZORPAY_KEY_SECRET || "";
    const secret = rawSecret.trim();
    if (!secret) {
      return NextResponse.json(
        { error: "RAZORPAY_KEY_SECRET missing on server" },
        { status: 500 }
      );
    }

    const payment = await db.payment.findFirst({
      where: { razorpayOrderId: razorpay_order_id, userId: user.id },
    });

    if (!payment || !isRazorpayPlanId(payment.planId)) {
      return NextResponse.json(
        { error: "Payment order was not found for this user" },
        { status: 404 }
      );
    }

    const generatedSignature = crypto
      .createHmac("sha256", secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (!signaturesMatch(generatedSignature, razorpay_signature)) {
      return NextResponse.json(
        { error: "Payment verification failed. Invalid signature." },
        { status: 400 }
      );
    }

    const keyId = (process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID || "").trim();
    const gateway = new Razorpay({ key_id: keyId, key_secret: secret });
    let receipt = await gateway.payments.fetch(razorpay_payment_id);
    if (receipt.status === "authorized") {
      await new Promise(resolve => setTimeout(resolve, 1200));
      receipt = await gateway.payments.fetch(razorpay_payment_id);
    }
    const flags = await settle(razorpay_order_id, receipt, razorpay_signature);
    if (!flags) {
      return NextResponse.json({ error: "Payment not confirmed yet. Check your access before retrying." }, { status: 409 });
    }

    return NextResponse.json({
      success: true,
      message: "Payment verified & entitlements unlocked successfully",
      planId: payment.planId,
      unlockedTenQuestions: !!flags.hasUnlockedTenQuestions,
      unlockedResume: !!flags.hasUnlockedResume,
      unlockedPdf: !!flags.hasUnlockedPdf,
      unlockedDoubts: !!flags.hasUnlockedDoubts,
    });
  } catch (error) {
    console.error("verify-payment error:", error);
    const message = error instanceof Error ? error.message : "Payment verification failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
