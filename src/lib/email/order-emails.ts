import { sendEmail } from "./transporter";
import { BRAND } from "@/config/brand";
import { db } from "@/lib/db";

export async function sendOrderStatusEmail({
  to,
  customerName,
  orderNumber,
  status,
  totalEtb,
  url,
  locale = "en",
}: {
  to: string;
  customerName: string;
  orderNumber: string;
  status: "PLACED" | "CONFIRMED" | "DISPATCHED" | "DELIVERED" | "CANCELLED";
  totalEtb: string;
  url: string;
  locale?: string;
}) {
  const labelsEn: Record<typeof status, { subj: string; msg: string }> = {
    PLACED: {
      subj: `Order ${orderNumber} received — ${BRAND.name}`,
      msg: `Thank you for your order ${orderNumber} (ETB ${totalEtb}). Our team will confirm it shortly.`,
    },
    CONFIRMED: {
      subj: `Order ${orderNumber} confirmed — ${BRAND.name}`,
      msg: `Your order ${orderNumber} (ETB ${totalEtb}) has been confirmed and is being prepared for dispatch.`,
    },
    DISPATCHED: {
      subj: `Order ${orderNumber} dispatched — ${BRAND.name}`,
      msg: `Your order ${orderNumber} (ETB ${totalEtb}) is out for delivery.`,
    },
    DELIVERED: {
      subj: `Order ${orderNumber} delivered — ${BRAND.name}`,
      msg: `Your order ${orderNumber} (ETB ${totalEtb}) has been marked delivered. Thank you for doing business with us.`,
    },
    CANCELLED: {
      subj: `Order ${orderNumber} cancelled — ${BRAND.name}`,
      msg: `Your order ${orderNumber} has been cancelled. Contact support if you have questions.`,
    },
  };
  const labelsAm: Record<typeof status, { subj: string; msg: string }> = {
    PLACED: {
      subj: `ትዕዛዝ ${orderNumber} ደርሷል — ${BRAND.nameAm}`,
      msg: `ትዕዛዝዎ ${orderNumber} (ETB ${totalEtb}) ደርሷል። ቡድናችን በቅርቡ ያረጋግጣል።`,
    },
    CONFIRMED: {
      subj: `ትዕዛዝ ${orderNumber} ተረጋግጧል — ${BRAND.nameAm}`,
      msg: `ትዕዛዝዎ ${orderNumber} (ETB ${totalEtb}) ተረጋግጦ ለማድረስ እየተዘጋጀ ነው።`,
    },
    DISPATCHED: {
      subj: `ትዕዛዝ ${orderNumber} ተልኳል — ${BRAND.nameAm}`,
      msg: `ትዕዛዝዎ ${orderNumber} (ETB ${totalEtb}) ለማድረስ ወጥቷል።`,
    },
    DELIVERED: {
      subj: `ትዕዛዝ ${orderNumber} ደርሷል — ${BRAND.nameAm}`,
      msg: `ትዕዛዝዎ ${orderNumber} (ETB ${totalEtb}) ተረክቧል። ስለገዙን እናመሰግናለን።`,
    },
    CANCELLED: {
      subj: `ትዕዛዝ ${orderNumber} ተሰርዟል — ${BRAND.nameAm}`,
      msg: `ትዕዛዝዎ ${orderNumber} ተሰርዟል።`,
    },
  };

  const chosen = locale === "am" ? labelsAm[status] : labelsEn[status];
  const btnText = locale === "am" ? "ትዕዛዝ ይመልከቱ" : "Track Order";
  const greeting = locale === "am" ? `ሰላም ${customerName}፣` : `Hello ${customerName},`;

  const html = `
    <!DOCTYPE html>
    <html>
      <head><meta charset="utf-8"></head>
      <body style="font-family: sans-serif; background:#f9fafb; padding:24px; color:#111827;">
        <div style="max-width:560px; margin:0 auto; background:#fff; border-radius:8px; padding:28px; border:1px solid #e5e7eb;">
          <h2 style="margin-top:0;">${chosen.subj}</h2>
          <p>${greeting}</p>
          <p>${chosen.msg}</p>
          <p><a href="${url}" style="display:inline-block; background:#C8372D; color:#fff; padding:10px 20px; border-radius:6px; text-decoration:none; font-weight:600;">${btnText}</a></p>
        </div>
      </body>
    </html>
  `;

  try {
    return await sendEmail({ to, subject: chosen.subj, html });
  } catch {
    return null;
  }
}

export async function notifyOrderCustomer(
  orderId: string,
  status: "CONFIRMED" | "DISPATCHED" | "DELIVERED" | "CANCELLED"
) {
  try {
    const order = await db.salesOrder.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        number: true,
        total: true,
        customer: { select: { businessName: true, email: true } },
      },
    });
    if (!order?.customer?.email) return;
    await sendOrderStatusEmail({
      to: order.customer.email,
      customerName: order.customer.businessName,
      orderNumber: order.number,
      status,
      totalEtb: order.total.toFixed(2),
      url: `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/en/account/orders/${order.id}`,
    });
  } catch {
    // Non-blocking notification
  }
}
