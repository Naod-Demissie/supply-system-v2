"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { updatePayrollSettingsAction } from "@/features/staff/actions";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

const WEEKDAYS = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
] as const;
type Weekday = (typeof WEEKDAYS)[number];

export function PayrollSettingsPanel({
  initialWeeklyOffDays,
  initialAbsentDaysAffectPay,
  canEdit,
}: {
  initialWeeklyOffDays: string[];
  initialAbsentDaysAffectPay: boolean;
  canEdit: boolean;
}) {
const tMessages: Record<string, string> = {"tabs.business":"Business","tabs.bankAccounts":"Bank Accounts","tabs.tax":"Tax","tabs.inventory":"Inventory","tabs.notifications":"Notifications","tabs.receipts":"Receipts","tabs.localization":"Localization","tabs.payroll":"Payroll","tabs.warehouses":"Warehouses","businessTitle":"Company Business Profile","bankAccounts.title":"Company Bank & Petty Cash Accounts","bankAccounts.description":"Configure verified Ethiopian bank accounts and digital wallets for payment verification and collections.","bankAccounts.accountSingle":"account configured","bankAccounts.accountPlural":"accounts configured","bankAccounts.addAccountPrompt":"Add Bank Account","bankAccounts.addAccountSubprompt":"Verified Ethiopian bank accounts and mobile wallets used for customer payment verifications.","bankAccounts.bankOrWallet":"Bank / Digital Wallet Provider","bankAccounts.accountOrPhone":"Account / Phone Number","bankAccounts.accountHolderName":"Account Holder / Business Name","bankAccounts.enterHint":"Press Enter or click 'Add Account' to save this account to the list.","bankAccounts.addAccount":"Add Account","bankAccounts.noAccountsAdded":"No bank accounts configured yet.","bankAccounts.enterAccountError":"Please enter an account number or mobile wallet phone number.","bankAccounts.duplicateAccountError":"This account number has already been added.","businessDescription":"Legal identification and contact information printed on official receipts and tax invoices.","companyName":"Company Legal Name","pharmacyNamePlaceholder":"e.g. Serkalem Import and Export","tinLabel":"Tax Identification Number (TIN)","tinHelp":"10-digit national tax identification number registered with the Ministry of Revenue.","vatRegLabel":"VAT Registration Number","licenseLabel":"Trade License No.","taxTitle":"Value Added Tax (VAT) Configuration","taxDescription":"Set national standard VAT rates and pricing calculation policies.","vatRateLabel":"Standard VAT Rate (%)","pricesIncludeVat":"Catalog Prices Include VAT","pricesIncludeVatDesc":"When enabled, product prices entered in the catalog are treated as VAT-inclusive.","taxPreviewTitle":"Tax Calculation Preview","taxPreviewHelp":"How a 100 ETB product will be billed:","taxHistoricalNote":"Historical sales record VAT rates at time of transaction and are not altered by changing this rate.","inventoryTitle":"Inventory Expiry Alert Configuration","inventoryDescription":"Set thresholds for batch shelf-life warnings and near-expiry discounting.","expiryAlertWindow":"Default Expiry Alert Window (Days)","expiryAlertWindowHelp":"Items reaching this window appear on the Expiry Monitor and trigger warning notifications.","defaultLowStockThreshold":"Default Low Stock Reorder Threshold","defaultLowStockThresholdHelp":"Default minimum stock unit threshold that triggers reorder alerts.","notificationsTitle":"Automated Email Notifications","notificationsDescription":"Configure automated alerts dispatched via email for operations.","batchExpiryEmail":"Batch Expiry Warning Emails","batchExpiryEmailDesc":"Dispatches daily notifications for batches approaching the alert window.","lowStockEmail":"Low Stock Reorder Emails","lowStockEmailDesc":"Alerts managers when inventory falls below defined warehouse reorder levels.","dailySummaryEmail":"Daily Sales Summary Email","dailySummaryEmailDesc":"Sends end-of-day revenue, day-close, and payment breakdowns to admins.","channelTitle":"Configured Delivery Channel","channelDesc":"Notifications are dispatched through the configured SMTP mail gateway to active System Admin and Admin email addresses.","cronSchedule":"Cron Schedule:","cronDaily":"Daily at 23:00 UTC","timezone":"Timezone:","timezoneEat":"East Africa Time (EAT / UTC+3)","receiptsTitle":"Receipt Footer Customization","receiptsDescription":"Customize the footer message printed on A4 PDF invoices and documents.","receiptFooterLabel":"Receipt Footer Message","receiptFooterHelp":"Appears at the bottom of A4 PDF printed invoices and receipts. Supports English and Amharic Unicode text.","receiptFooterPlaceholder":"e.g. Thank you for your business! Please verify goods upon delivery.","liveSimulation":"Live simulation","receiptSampleTotals":"... [Receipt Items & Totals] ...","receiptSampleTagline":"Reliable Wholesale Food Distribution","localizationTitle":"System Localization Defaults","localizationDescription":"Default language and calendar system assigned to new user accounts and system templates.","defaultLanguage":"Default System Language","defaultCalendar":"Default Calendar","ethiopianCalendar":"Ethiopian Calendar (EC)","gregorianCalendar":"Gregorian Calendar (GC)","saveSettings":"Save Settings","savingSettings":"Saving Settings...","saved":"Saved","discardChanges":"Discard Changes","unsavedChangesTitle":"Unsaved Changes:","unsavedChangesDesc":"You have modified configuration parameters. Saving will apply all modified sections across the organization.","payrollSettingsTitle":"Payroll settings","payrollSettingsDescription":"Configure weekly rest days and whether absences reduce salary.","weeklyOffDays":"Weekly off days","weeklyOffDescription":"Dates without an attendance record default to day off.","weekdays.SUNDAY":"Sunday","weekdays.MONDAY":"Monday","weekdays.TUESDAY":"Tuesday","weekdays.WEDNESDAY":"Wednesday","weekdays.THURSDAY":"Thursday","weekdays.FRIDAY":"Friday","weekdays.SATURDAY":"Saturday","absentDaysAffectPay":"Absent days affect pay","absentPayDescription":"When off, only unpaid leave reduces pay.","savePayroll":"Save payroll settings","savingPayroll":"Saving...","payrollSaved":"Payroll settings saved.","payrollSaveFailed":"Could not save payroll settings.","logoLabel":"Company logo","logoHelp":"PNG, JPEG, or WebP image. Maximum file size: 512 KB.","logoPreviewAlt":"Company logo preview","removeLogo":"Remove logo","logoInvalidType":"Choose a PNG, JPEG, or WebP image.","logoTooLarge":"Choose an image that is 512 KB or smaller.","logoReadError":"The selected image could not be read. Try another file.","slipPreviewTitle":"Document Footer Preview (A4 PDF)"};
const t = (key: string) => tMessages[key] ?? key;
  const [weeklyOffDays, setWeeklyOffDays] = useState<Weekday[]>(
    WEEKDAYS.filter((day) => initialWeeklyOffDays.includes(day))
  );
  const [absentDaysAffectPay, setAbsentDaysAffectPay] = useState(
    initialAbsentDaysAffectPay
  );
  const [pending, startTransition] = useTransition();

  function toggleDay(day: Weekday, checked: boolean) {
    setWeeklyOffDays((current) =>
      checked ? [...new Set([...current, day])] : current.filter((value) => value !== day)
    );
  }

  function save() {
    startTransition(async () => {
      const result = await updatePayrollSettingsAction({
        weeklyOffDays,
        absentDaysAffectPay,
      });
      if (!result?.data?.success) {
        toast.error(result?.serverError || "Could not save payroll settings.");
        return;
      }
      toast.success("Payroll settings saved.");
    });
  }

  return (
    <div className="space-y-6">
      <section className="space-y-3 rounded-xl border bg-card p-5">
        <h2 className="font-semibold">{"Weekly off days"}</h2>
        <p className="text-muted-foreground text-sm">{"Dates without an attendance record default to day off."}</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {WEEKDAYS.map((day) => (
            <label key={day} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={weeklyOffDays.includes(day)}
                onChange={(event) => toggleDay(day, event.target.checked)}
                disabled={!canEdit || pending}
                className="size-4 accent-primary"
              />
              <span className="text-sm">{t(`weekdays.${day}`)}</span>
            </label>
          ))}
        </div>
      </section>
      <section className="flex items-start gap-3 rounded-xl border bg-card p-5">
        <Switch
          checked={absentDaysAffectPay}
          onCheckedChange={setAbsentDaysAffectPay}
          disabled={!canEdit || pending}
          aria-label={"Absent days affect pay"}
        />
        <div className="space-y-1">
          <Label>{"Absent days affect pay"}</Label>
          <p className="text-muted-foreground text-sm">{"When off, only unpaid leave reduces pay."}</p>
        </div>
      </section>
      {canEdit && (
        <Button type="button" onClick={save} disabled={pending || weeklyOffDays.length === 0}>
          {pending ? "Saving..." : "Save payroll settings"}
        </Button>
      )}
    </div>
  );
}
