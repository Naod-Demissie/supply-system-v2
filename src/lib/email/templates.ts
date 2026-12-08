import { sendEmail } from "./transporter";
import { BRAND } from "@/config/brand";

interface EmailArgs {
  to: string;
  name: string;
  url: string;
  locale?: string;
}

export async function sendInviteEmail({ to, name, url, locale = "en" }: EmailArgs) {
  let subject = `You have been invited to ${BRAND.name}`;
  let greeting = `Hello ${name},`;
  let body = `You have been invited to join ${BRAND.name}. Please click the button below to set up your password and access your account:`;
  let buttonText = "Accept Invitation & Set Password";
  let footer = "This invitation link will expire in 48 hours. If you did not expect this invitation, please ignore this email.";

  if (locale === "am") {
    subject = `ወደ ${BRAND.nameAm} ተጋብዘዋል`;
    greeting = `ሰላም ${name}፣`;
    body = `ወደ ${BRAND.nameAm} እንዲቀላቀሉ ተጋብዘዋል። እባክዎ የይለፍ ቃልዎን ለማዘጋጀት እና መለያዎን ለመክፈት ከታች ያለውን ቁልፍ ይጫኑ፡`;
    buttonText = "ግብዣውን ይቀበሉ እና የይለፍ ቃል ያዘጋጁ";
    footer = "ይህ የግብዣ አገናኝ በ 48 ሰዓታት ውስጥ ያበቃል። ይህን ግብዣ ካልጠበቁት፣ እባክዎ ይህን ኢሜይል ችላ ይበሉት።";
  }

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f9fafb; margin: 0; padding: 24px; color: #111827; }
          .container { max-width: 560px; margin: 0 auto; background: #ffffff; border-radius: 8px; padding: 32px; border: 1px solid #e5e7eb; }
          .btn { display: inline-block; background-color: #C8372D; color: #ffffff !important; font-weight: 600; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
          .footer { font-size: 13px; color: #6b7280; margin-top: 24px; border-top: 1px solid #e5e7eb; padding-top: 16px; }
        </style>
      </head>
      <body>
        <div class="container">
          <h2>${subject}</h2>
          <p>${greeting}</p>
          <p>${body}</p>
          <p><a href="${url}" class="btn" target="_blank">${buttonText}</a></p>
          <p class="footer">${footer}</p>
        </div>
      </body>
    </html>
  `;

  return sendEmail({ to, subject, html });
}

export async function sendPasswordResetEmail({ to, name, url, locale = "en" }: EmailArgs) {
  let subject = `Reset your ${BRAND.name} password`;
  let greeting = `Hello ${name},`;
  let body = "We received a request to reset your password. Click the button below to set a new password:";
  let buttonText = "Reset Password";
  let footer = "If you did not request a password reset, you can safely ignore this email. Your password will not change until you access the link above.";

  if (locale === "am") {
    subject = `የ${BRAND.nameAm} የይለፍ ቃልዎን ዳግም ያስጀምሩ`;
    greeting = `ሰላም ${name}፣`;
    body = "የይለፍ ቃልዎን ዳግም ለማስጀመር ጥያቄ ደርሶናል። አዲስ የይለፍ ቃል ለማዘጋጀት ከታች ያለውን ቁልፍ ይጫኑ፡";
    buttonText = "የይለፍ ቃል ዳግም አስጀምር";
    footer = "የይለፍ ቃል ዳግም ማስጀመር ካልጠየቁ ይህንን ኢሜይል ችላ ማለት ይችላሉ። ከላይ ያለውን አገናኝ ካልተጠቀሙ የይለፍ ቃልዎ አይቀየርም።";
  }

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f9fafb; margin: 0; padding: 24px; color: #111827; }
          .container { max-width: 560px; margin: 0 auto; background: #ffffff; border-radius: 8px; padding: 32px; border: 1px solid #e5e7eb; }
          .btn { display: inline-block; background-color: #C8372D; color: #ffffff !important; font-weight: 600; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
          .footer { font-size: 13px; color: #6b7280; margin-top: 24px; border-top: 1px solid #e5e7eb; padding-top: 16px; }
        </style>
      </head>
      <body>
        <div class="container">
          <h2>${subject}</h2>
          <p>${greeting}</p>
          <p>${body}</p>
          <p><a href="${url}" class="btn" target="_blank">${buttonText}</a></p>
          <p class="footer">${footer}</p>
        </div>
      </body>
    </html>
  `;

  return sendEmail({ to, subject, html });
}

// -----------------------------------------------------------------------
// Alert Email Templates (Expiry, Low Stock, Daily Summary)
// -----------------------------------------------------------------------

export interface ExpiryAlertItem {
  productName: string;
  batchNumber: string;
  expiryDate: string;
  daysRemaining: number;
  isExpired: boolean;
  quantity: number;
}

export interface ExpiryAlertEmailArgs {
  to: string;
  name: string;
  warehouseName: string;
  alertDays: number;
  items: ExpiryAlertItem[];
  url: string;
  locale?: string;
}

export async function sendExpiryAlertEmail({
  to,
  name,
  warehouseName,
  alertDays,
  items,
  url,
  locale = "en",
}: ExpiryAlertEmailArgs) {
  let subject = `[Urgent] Expiry Alert: ${items.length} Batches at ${warehouseName}`;
  let greeting = `Hello ${name},`;
  let desc = `The following items at <strong>${warehouseName}</strong> are expired or will expire within the next <strong>${alertDays} days</strong>. Please review them for priority FEFO picking or quarantine.`;
  let btnText = "View Expiry Report";
  let footer = "You received this alert because you are assigned to this warehouse and have expiry alerts enabled.";

  if (locale === "am") {
    subject = `[አስቸኳይ] የጊዜ ማብቂያ ማስጠንቀቂያ፡ ${items.length} ባቾች በ${warehouseName}`;
    greeting = `ሰላም ${name}፣`;
    desc = `በ<strong>${warehouseName}</strong> የሚገኙ የሚከተሉት ምርቶች ጊዜያቸው ያለፈ ወይም በሚቀጥሉት <strong>${alertDays} ቀናት</strong> ውስጥ የሚያበቃ ነው። እባክዎ በፍጥነት ቅድሚያ እንዲሰጣቸው ወይም እንዲለዩ ይመርምሩ።`;
    btnText = "የጊዜ ማብቂያ ሪፖርቱን ይመልከቱ";
    footer = "ይህንን ማስጠንቀቂያ ያገኙት በዚህ መጋዘን የተመደቡ በመሆንዎ እና የማስጠንቀቂያ አገልግሎት ስለመረጡ ነው።";
  }

  const tableRows = items
    .slice(0, 15)
    .map(
      (item) => `
      <tr style="border-bottom: 1px solid #e5e7eb;">
        <td style="padding: 8px; font-size: 13px;">${item.productName}</td>
        <td style="padding: 8px; font-size: 13px; font-family: monospace;">${item.batchNumber}</td>
        <td style="padding: 8px; font-size: 13px;">${item.expiryDate}</td>
        <td style="padding: 8px; font-size: 13px; font-weight: bold; color: ${item.isExpired ? "#b91c1c" : "#d97706"};">
          ${item.isExpired ? "EXPIRED" : `${item.daysRemaining}d left`}
        </td>
        <td style="padding: 8px; font-size: 13px; text-align: right; font-weight: bold;">${item.quantity}</td>
      </tr>
    `
    )
    .join("");

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f9fafb; margin: 0; padding: 20px; color: #111827; }
          .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px; padding: 28px; border: 1px solid #e5e7eb; }
          .btn { display: inline-block; background-color: #b91c1c; color: #ffffff !important; font-weight: 600; padding: 10px 20px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
          .table { width: 100%; border-collapse: collapse; margin-top: 16px; margin-bottom: 20px; }
          .th { text-align: left; padding: 8px; background: #f3f4f6; font-size: 12px; color: #4b5563; }
          .footer { font-size: 12px; color: #6b7280; margin-top: 24px; border-top: 1px solid #e5e7eb; padding-top: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <h2 style="color: #b91c1c; margin-top: 0;">${subject}</h2>
          <p>${greeting}</p>
          <p>${desc}</p>
          <table class="table">
            <thead>
              <tr>
                <th class="th">Product</th>
                <th class="th">Batch</th>
                <th class="th">Expiry</th>
                <th class="th">Status</th>
                <th class="th" style="text-align: right;">Qty</th>
              </tr>
            </thead>
            <tbody>
              ${tableRows}
            </tbody>
          </table>
          ${items.length > 15 ? `<p style="font-size: 12px; color: #6b7280;">...and ${items.length - 15} more batches.</p>` : ""}
          <p><a href="${url}" class="btn" target="_blank">${btnText}</a></p>
          <p class="footer">${footer}</p>
        </div>
      </body>
    </html>
  `;

  return sendEmail({ to, subject, html });
}

export interface LowStockAlertItem {
  productName: string;
  categoryName: string;
  onHand: number;
  reorderLevel: number;
  deficit: number;
}

export interface LowStockAlertEmailArgs {
  to: string;
  name: string;
  warehouseName: string;
  items: LowStockAlertItem[];
  url: string;
  locale?: string;
}

export async function sendLowStockAlertEmail({
  to,
  name,
  warehouseName,
  items,
  url,
  locale = "en",
}: LowStockAlertEmailArgs) {
  let subject = `[Alert] Low Stock Alert: ${items.length} Products at ${warehouseName}`;
  let greeting = `Hello ${name},`;
  let desc = `The following products at <strong>${warehouseName}</strong> have fallen to or below their designated reorder level. Please initiate purchase orders to prevent stock-outs.`;
  let btnText = "View Low Stock Report";
  let footer = "You received this alert because you are assigned to this warehouse and have low stock alerts enabled.";

  if (locale === "am") {
    subject = `[ማስጠንቀቂያ] ዝቅተኛ ክምችት ማስጠንቀቂያ፡ ${items.length} ምርቶች በ${warehouseName}`;
    greeting = `ሰላም ${name}፣`;
    desc = `በ<strong>${warehouseName}</strong> የሚገኙ የሚከተሉት ምርቶች ከተወሰነው የድጋሚ ማዘዣ መጠን በታች ደርሰዋል። እባክዎ እጥረት እንዳይፈጠር አዲስ የግዢ ትዕዛዝ ያዘጋጁ።`;
    btnText = "የዝቅተኛ ክምችት ሪፖርቱን ይመልከቱ";
    footer = "ይህንን ማስጠንቀቂያ ያገኙት በዚህ መጋዘን የተመደቡ በመሆንዎ እና የማስጠንቀቂያ አገልግሎት ስለመረጡ ነው።";
  }

  const tableRows = items
    .slice(0, 15)
    .map(
      (item) => `
      <tr style="border-bottom: 1px solid #e5e7eb;">
        <td style="padding: 8px; font-size: 13px;">${item.productName}</td>
        <td style="padding: 8px; font-size: 13px; color: #6b7280;">${item.categoryName}</td>
        <td style="padding: 8px; font-size: 13px; text-align: right; font-weight: bold; color: ${item.onHand === 0 ? "#b91c1c" : "#d97706"};">${item.onHand}</td>
        <td style="padding: 8px; font-size: 13px; text-align: right;">${item.reorderLevel}</td>
        <td style="padding: 8px; font-size: 13px; text-align: right; font-weight: bold; color: #b91c1c;">-${item.deficit}</td>
      </tr>
    `
    )
    .join("");

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f9fafb; margin: 0; padding: 20px; color: #111827; }
          .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px; padding: 28px; border: 1px solid #e5e7eb; }
          .btn { display: inline-block; background-color: #ea580c; color: #ffffff !important; font-weight: 600; padding: 10px 20px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
          .table { width: 100%; border-collapse: collapse; margin-top: 16px; margin-bottom: 20px; }
          .th { text-align: left; padding: 8px; background: #f3f4f6; font-size: 12px; color: #4b5563; }
          .footer { font-size: 12px; color: #6b7280; margin-top: 24px; border-top: 1px solid #e5e7eb; padding-top: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <h2 style="color: #ea580c; margin-top: 0;">${subject}</h2>
          <p>${greeting}</p>
          <p>${desc}</p>
          <table class="table">
            <thead>
              <tr>
                <th class="th">Product</th>
                <th class="th">Category</th>
                <th class="th" style="text-align: right;">On Hand</th>
                <th class="th" style="text-align: right;">Reorder Lvl</th>
                <th class="th" style="text-align: right;">Shortage</th>
              </tr>
            </thead>
            <tbody>
              ${tableRows}
            </tbody>
          </table>
          ${items.length > 15 ? `<p style="font-size: 12px; color: #6b7280;">...and ${items.length - 15} more products.</p>` : ""}
          <p><a href="${url}" class="btn" target="_blank">${btnText}</a></p>
          <p class="footer">${footer}</p>
        </div>
      </body>
    </html>
  `;

  return sendEmail({ to, subject, html });
}

export interface DailySummaryEmailArgs {
  to: string;
  name: string;
  warehouseName: string;
  summaryDate: string;
  grossSales: string;
  salesCount: number;
  dayClosesCount: number;
  lowStockCount: number;
  expiringCount: number;
  url: string;
  locale?: string;
}

export async function sendDailySummaryEmail({
  to,
  name,
  warehouseName,
  summaryDate,
  grossSales,
  salesCount,
  dayClosesCount,
  lowStockCount,
  expiringCount,
  url,
  locale = "en",
}: DailySummaryEmailArgs) {
  let subject = `Daily Operations Summary (${summaryDate}) — ${warehouseName}`;
  let greeting = `Hello ${name},`;
  let desc = `Here is your daily distribution operations summary for <strong>${warehouseName}</strong> for yesterday (${summaryDate}).`;
  let btnText = "Open Dashboard";
  let footer = "You received this daily report because daily summary emails are enabled.";

  if (locale === "am") {
    subject = `የዕለቱ የስራ ክንውን ማጠቃለያ (${summaryDate}) — ${warehouseName}`;
    greeting = `ሰላም ${name}፣`;
    desc = `የትናንትናው (${summaryDate}) የ<strong>${warehouseName}</strong> የስራ ክንውን ማጠቃለያ ሪፖርት እንደሚከተለው ቀርቧል።`;
    btnText = "ዳሽቦርዱን ክፈት";
    footer = "ይህንን የዕለት ሪፖርት ያገኙት የዕለት ማጠቃለያ አገልግሎት ስለመረጡ ነው።";
  }

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f9fafb; margin: 0; padding: 20px; color: #111827; }
          .container { max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 8px; padding: 28px; border: 1px solid #e5e7eb; }
          .card-grid { display: table; width: 100%; margin: 20px 0; }
          .card-row { display: table-row; }
          .card-cell { display: table-cell; width: 50%; padding: 12px; border: 1px solid #e5e7eb; background: #f9fafb; border-radius: 6px; }
          .btn { display: inline-block; background-color: #2F6B3F; color: #ffffff !important; font-weight: 600; padding: 10px 20px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
          .footer { font-size: 12px; color: #6b7280; margin-top: 24px; border-top: 1px solid #e5e7eb; padding-top: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <h2 style="color: #2F6B3F; margin-top: 0;">${subject}</h2>
          <p>${greeting}</p>
          <p>${desc}</p>
          <div class="card-grid">
            <div class="card-row">
              <div class="card-cell">
                <div style="font-size: 11px; color: #6b7280; text-transform: uppercase;">Gross Sales</div>
                <div style="font-size: 20px; font-weight: bold; color: #2F6B3F; margin-top: 4px;">ETB ${grossSales}</div>
                <div style="font-size: 12px; color: #6b7280; margin-top: 2px;">${salesCount} transactions</div>
              </div>
              <div class="card-cell">
                <div style="font-size: 11px; color: #6b7280; text-transform: uppercase;">Approved Day Closes</div>
                <div style="font-size: 20px; font-weight: bold; color: #1e293b; margin-top: 4px;">${dayClosesCount}</div>
                <div style="font-size: 12px; color: #6b7280; margin-top: 2px;">Field day closes approved</div>
              </div>
            </div>
            <div class="card-row">
              <div class="card-cell">
                <div style="font-size: 11px; color: #6b7280; text-transform: uppercase;">Low Stock Items</div>
                <div style="font-size: 20px; font-weight: bold; color: #ea580c; margin-top: 4px;">${lowStockCount}</div>
                <div style="font-size: 12px; color: #6b7280; margin-top: 2px;">At/below reorder level</div>
              </div>
              <div class="card-cell">
                <div style="font-size: 11px; color: #6b7280; text-transform: uppercase;">Expiring Batches</div>
                <div style="font-size: 20px; font-weight: bold; color: #b91c1c; margin-top: 4px;">${expiringCount}</div>
                <div style="font-size: 12px; color: #6b7280; margin-top: 2px;">Within alert window</div>
              </div>
            </div>
          </div>
          <p><a href="${url}" class="btn" target="_blank">${btnText}</a></p>
          <p class="footer">${footer}</p>
        </div>
      </body>
    </html>
  `;

  return sendEmail({ to, subject, html });
}
