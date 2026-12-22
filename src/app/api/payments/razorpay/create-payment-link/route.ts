import { db } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";
import Razorpay from "razorpay";
import { getCurrentUser } from "@/lib/auth";
import { ownsPlan, isRazorpayPlanId, RAZORPAY_PLANS } from "@/lib/payments/razorpay-plans";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const { planId, origin } = body || {};

    if (!planId || typeof planId !== "string" || !isRazorpayPlanId(planId)) {
      return NextResponse.json(
        { error: "Invalid plan selected" },
        { status: 400 }
      );
    }

    const rawKeyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID || "";
    const rawKeySecret = process.env.RAZORPAY_KEY_SECRET || "";
    const keyId = rawKeyId.trim();
    const keySecret = rawKeySecret.trim();

    if (!keyId || !keySecret) {
      return NextResponse.json(
        { error: "Razorpay API credentials are not configured on the server." },
        { status: 500 }
      );
    }

    const RazorpayClass = (typeof Razorpay === "function" ? Razorpay : (Razorpay as any).default) || Razorpay;
    const razorpay = new RazorpayClass({
      key_id: keyId,
      key_secret: keySecret,
    });

    const profile = await db.profile.findUnique({ where: { userId: user.id } });
    if (ownsPlan(profile, planId)) {
      return NextResponse.json({ error: "You already own this plan." }, { status: 409 });
    }

    const planInfo = RAZORPAY_PLANS[planId];
    const cleanUsername = user.username.replace(/[^a-zA-Z0-9]/g, "") || "student";
    const customerEmail = user.email && user.email.includes("@") ? user.email : `${cleanUsername}@studysparks.cloud`;

    // Determine the callback URL so the user returns to the right environment. The client-supplied
    // origin is only honoured if it matches a trusted origin, otherwise a payment redirect (with its
    // signature) could be sent to an attacker-controlled site.
    const trustedOrigins = new Set<string>([req.nextUrl.origin]);
    const envAppUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
    if (envAppUrl) {
      try {
        trustedOrigins.add(new URL(envAppUrl).origin);
      } catch {
        // ignore malformed env value
      }
    }

    let callbackBaseUrl = req.nextUrl.origin;
    if (typeof origin === "string" && origin.startsWith("http")) {
      try {
        const requested = new URL(origin.trim()).origin;
        if (trustedOrigins.has(requested)) callbackBaseUrl = requested;
      } catch {
        // fall through to default
      }
    } else if (envAppUrl) {
      callbackBaseUrl = envAppUrl;
    }
    callbackBaseUrl = callbackBaseUrl.replace(/\/+$/, "");

    const callbackUrl = `${callbackBaseUrl}/api/payments/razorpay/callback?planId=${encodeURIComponent(planId)}&userId=${encodeURIComponent(user.id)}`;

    // Create official Razorpay hosted payment link (https://rzp.io/rzp/...)
    // Full HTTPS top-level window natively opens Google Pay, PhonePe, Paytm on mobile with 0 iframe restrictions
    const paymentLink = await razorpay.paymentLink.create({
      amount: planInfo.amountPaise,
      currency: "INR",
      accept_partial: false,
      description: `StudySpark: ${planInfo.name}`,
      customer: {
        name: user.username,
        email: customerEmail,
      },
      notify: {
        sms: false,
        email: false,
      },
      reminder_enable: false,
      notes: {
        userId: user.id,
        planId,
        planName: planInfo.name,
      },
      callback_url: callbackUrl,
      callback_method: "get",
    });

    await db.payment.create({
      data: { userId: user.id, razorpayOrderId: paymentLink.id, planId, amount: planInfo.amountPaise },
    });

    return NextResponse.json({
      paymentUrl: paymentLink.short_url,
      paymentLinkId: paymentLink.id,
      amount: planInfo.amountPaise,
      currency: "INR",
      planId,
    });
  } catch (error) {
    console.error("[Razorpay] create-payment-link error:", error);
    const message = error instanceof Error ? error.message : "Failed to create payment link";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
