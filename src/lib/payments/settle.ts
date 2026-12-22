import { db } from "@/lib/db";
import { isRazorpayPlanId, purchasedAccess } from "./razorpay-plans";

type Receipt = {
  id: string;
  status: string;
  currency: string;
  amount: number | string;
  order_id?: string | null;
};

// Only call with a signed webhook or a payment fetched from Razorpay.
export async function settle(orderId: string, receipt: Receipt, signature?: string) {
  const order = await db.payment.findUnique({ where: { razorpayOrderId: orderId } });
  if (!order || !isRazorpayPlanId(order.planId)) return null;
  if (!receipt.id || receipt.status !== "captured" || receipt.order_id !== orderId ||
      receipt.currency !== order.currency || Number(receipt.amount) !== order.amount ||
      (order.razorpayPaymentId && order.razorpayPaymentId !== receipt.id)) return null;

  const flags = purchasedAccess(order.planId, order.amount, order.currency);
  const userId = order.userId;
  await db.$transaction([
    db.payment.update({
      where: { razorpayOrderId: orderId },
      data: { status: "paid", razorpayPaymentId: receipt.id, razorpaySignature: signature },
    }),
    db.profile.upsert({ where: { userId }, create: { userId, ...flags }, update: flags }),
  ]);
  return flags;
}
