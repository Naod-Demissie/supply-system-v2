"use client";

import { useMemo, useState } from "react";
import { createFieldSaleAction } from "@/features/field/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button, buttonVariants } from "@/components/ui/button";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { compressAndUploadFile } from "@/lib/upload-client";
import {
  computeFieldSaleTotals,
  fieldMoneyToCents,
  formatFieldMoney,
} from "@/features/field/sale-totals";
import { toast } from "sonner";
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Landmark,
  Minus,
  Plus,
  Search,
  Share2,
  Trash2,
  Upload,
} from "lucide-react";

type FieldPaymentMethod = "CASH" | "BANK_TRANSFER" | "CREDIT";

interface FieldCustomer {
  id: string;
  businessName: string;
  email: string | null;
  creditEnabled: boolean;
  creditLimit: string;
  balance: string;
  hasOverdueInvoices: boolean;
}

interface FieldProduct {
  id: string;
  name: string;
  baseUnitName: string;
  vatApplicable: boolean;
  chargeDelivery: boolean;
  deliveryFee: string;
  availableBaseQuantity: number;
  earliestExpiry: string | null;
  units: Array<{
    id: string;
    name: string;
    factor: number;
    defaultPrice: string;
  }>;
}

interface CartLine {
  productId: string;
  unitId: string;
  quantity: number;
}

export function SalesVanSaleClient({
  customers,
  products,
  bankAccounts,
  vatRate,
  pricesIncludeVat,
  initialCustomerId,
  visitId,
}: {
  customers: FieldCustomer[];
  products: FieldProduct[];
  bankAccounts: Array<{
    id: string;
    bankName: string | null;
    name: string;
    accountNumber: string | null;
  }>;
  vatRate: string;
  pricesIncludeVat: boolean;
  initialCustomerId?: string;
  visitId?: string;
}) {
const tMessages: Record<string, string> = {"title":"New van sale","description":"Build one sale for a customer from your van stock.","officeSaleRestricted":"Sales representatives must record field sales from their assigned van.","customer":"Customer","searchCustomer":"Search your customers","balance":"Balance ETB {amount}","noCustomers":"No customers found for your route.","creditStatus":"Credit eligibility","creditAvailable":"Available","creditUnavailable":"Credit unavailable","creditBalance":"Balance ETB {balance} · Limit {limit}","noCreditLimit":"No limit","overdueWarning":"This customer has overdue invoices. Credit is blocked.","addProducts":"Add products","searchProducts":"Search van stock","noVanStock":"No sellable stock in your van","requestStockHint":"Request stock from your store keeper to make a sale.","noProductsMatch":"No matching products.","earliestExpiry":"FEFO from {date}","addProduct":"Add {product}","cartTitle":"Sale items ({count})","emptyCart":"Add a product to start this sale.","removeProduct":"Remove {product}","unit":"Sellable unit","decreaseQuantity":"Decrease quantity","increaseQuantity":"Increase quantity","paymentMethod":"Payment method","cash":"Cash","bankTransfer":"Bank transfer","credit":"Credit","bankAccount":"Deposit account","selectBankAccount":"Choose a bank account","bank":"Bank","noBankAccounts":"No active bank accounts are configured.","transferReference":"Transfer reference","transferProof":"Transfer proof (image or PDF, up to 5 MB)","uploadingProof":"Uploading proof…","proofTooLarge":"The proof file must be 5 MB or smaller.","proofUploadFailed":"Could not upload the transfer proof.","completeRequiredFields":"Choose a customer and add at least one product.","transferRequirements":"Choose the receiving account and upload transfer proof.","subtotal":"Subtotal","vat":"VAT","deliveryFees":"Delivery fees","total":"Total","recordingSale":"Recording sale…","completeSale":"Complete sale","saleRecorded":"Sale recorded","saleFailed":"Could not record the sale. Please try again.","invoice":"Sales invoice","invoiceNumber":"Invoice {number}","downloadInvoice":"Download invoice","shareInvoice":"Share invoice","invoiceShareText":"Sales invoice {number}","invoiceLinkCopied":"Invoice link copied.","startAnotherSale":"Start another sale"};
const t = (key: string) => tMessages[key] ?? key;
  const locale = "en";
  const [customerId, setCustomerId] = useState(
    customers.some((customer) => customer.id === initialCustomerId)
      ? initialCustomerId!
      : ""
  );
  const [customerSearch, setCustomerSearch] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [paymentMethod, setPaymentMethod] =
    useState<FieldPaymentMethod>("CASH");
  const [bankAccountId, setBankAccountId] = useState(bankAccounts[0]?.id ?? "");
  const [reference, setReference] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [proofName, setProofName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState<string | null>(null);
  const [saleResult, setSaleResult] = useState<{
    id: string;
    number: string;
  } | null>(null);

  const selectedCustomer = customers.find(
    (customer) => customer.id === customerId
  );
  const filteredCustomers = customers
    .filter((customer) =>
      customer.businessName.toLowerCase().includes(customerSearch.toLowerCase())
    )
    .slice(0, 8);
  const filteredProducts = products.filter((product) =>
    product.name.toLowerCase().includes(productSearch.toLowerCase())
  );
  const cartDetails = cart.flatMap((line) => {
    const product = products.find((item) => item.id === line.productId);
    const unit = product?.units.find((item) => item.id === line.unitId);
    if (!product || !unit) return [];
    return [{ line, product, unit }];
  });
  const totals = useMemo(
    () =>
      computeFieldSaleTotals(
        cartDetails.map(({ line, product, unit }) => ({
          quantity: line.quantity,
          unitPrice: unit.defaultPrice,
          vatApplicable: product.vatApplicable,
          chargeDelivery: product.chargeDelivery,
          deliveryFeePerUnit: product.deliveryFee,
        })),
        vatRate,
        pricesIncludeVat
      ),
    [cartDetails, pricesIncludeVat, vatRate]
  );
  const selectedCustomerBalance = selectedCustomer
    ? fieldMoneyToCents(selectedCustomer.balance)
    : 0;
  const selectedCustomerLimit = selectedCustomer
    ? fieldMoneyToCents(selectedCustomer.creditLimit)
    : 0;
  const creditBlocked =
    !selectedCustomer?.creditEnabled ||
    selectedCustomer.hasOverdueInvoices ||
    (selectedCustomerLimit > 0 &&
      selectedCustomerBalance + totals.totalCents > selectedCustomerLimit);

  const invalidateRequest = () => setIdempotencyKey(null);

  const availableInUnit = (
    product: FieldProduct,
    unit: FieldProduct["units"][number]
  ) => Math.floor(product.availableBaseQuantity / unit.factor);

  const addProduct = (product: FieldProduct) => {
    const unit = product.units[0];
    if (!unit || availableInUnit(product, unit) < 1) return;
    setCart((current) => {
      if (current.some((line) => line.productId === product.id)) return current;
      return [
        ...current,
        { productId: product.id, unitId: unit.id, quantity: 1 },
      ];
    });
    invalidateRequest();
  };

  const changeQuantity = (line: CartLine, change: number) => {
    const product = products.find((item) => item.id === line.productId);
    const unit = product?.units.find((item) => item.id === line.unitId);
    if (!product || !unit) return;
    const maximum = availableInUnit(product, unit);
    setCart((current) =>
      current
        .map((item) =>
          item === line
            ? { ...item, quantity: Math.min(maximum, item.quantity + change) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
    invalidateRequest();
  };

  const changeUnit = (line: CartLine, unitId: string) => {
    const product = products.find((item) => item.id === line.productId);
    const unit = product?.units.find((item) => item.id === unitId);
    if (!product || !unit) return;
    setCart((current) =>
      current.map((item) =>
        item === line
          ? {
              ...item,
              unitId,
              quantity: Math.min(item.quantity, availableInUnit(product, unit)),
            }
          : item
      )
    );
    invalidateRequest();
  };

  const uploadProof = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("The proof file must be 5 MB or smaller.");
      return;
    }
    setUploading(true);
    try {
      const url = await compressAndUploadFile(file, "payment-proofs");
      setProofUrl(url);
      setProofName(file.name);
      invalidateRequest();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not upload the transfer proof."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId || cart.length === 0) {
      toast.error("Choose a customer and add at least one product.");
      return;
    }
    if (paymentMethod === "BANK_TRANSFER" && (!bankAccountId || !proofUrl)) {
      toast.error("Choose the receiving account and upload transfer proof.");
      return;
    }
    if (paymentMethod === "CREDIT" && creditBlocked) {
      toast.error("Credit unavailable");
      return;
    }

    const requestKey = idempotencyKey ?? crypto.randomUUID();
    setIdempotencyKey(requestKey);
    setBusy(true);
    try {
      const res = await createFieldSaleAction({
        customerId,
        paymentMethod,
        bankAccountId:
          paymentMethod === "BANK_TRANSFER" ? bankAccountId : undefined,
        reference: reference || undefined,
        proofUrl: paymentMethod === "BANK_TRANSFER" ? proofUrl : undefined,
        visitId,
        idempotencyKey: requestKey,
        items: cart.map((line) => ({
          productId: line.productId,
          productUnitId: line.unitId,
          quantity: line.quantity,
        })),
      });
      if (res?.serverError) {
        toast.error(res.serverError);
        return;
      }
      if (res?.data?.id && res.data.number) {
        setSaleResult({ id: res.data.id, number: res.data.number });
        toast.success("Sale recorded");
      }
    } catch {
      toast.error("Could not record the sale. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const shareInvoice = async () => {
    if (!saleResult) return;
    const invoiceUrl = new URL(
      `/api/sales/${saleResult.id}/pdf`,
      window.location.origin
    ).toString();
    if (navigator.share) {
      await navigator.share({
        title: "Sales invoice",
        text: `Sales invoice ${saleResult.number}`,
        url: invoiceUrl,
      });
      return;
    }
    await navigator.clipboard.writeText(invoiceUrl);
    toast.success("Invoice link copied.");
  };

  if (saleResult) {
    return (
      <Card className="border-primary/20 overflow-hidden">
        <div className="bg-primary/5 px-5 py-6 text-center">
          <CheckCircle2 className="text-primary mx-auto h-12 w-12" />
          <h1 className="mt-3 text-xl font-bold">{"Sale recorded"}</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {`Invoice ${saleResult.number}`}
          </p>
        </div>
        <CardContent className="grid gap-3 p-5 sm:grid-cols-2">
          <a
            className={buttonVariants({ className: "h-11 w-full" })}
            href={`/api/sales/${saleResult.id}/pdf`}
            target="_blank"
            rel="noreferrer"
          >
            {"Download invoice"}
          </a>
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full"
            onClick={() => void shareInvoice()}
          >
            <Share2 className="mr-2 h-4 w-4" />
            {"Share invoice"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="h-11 sm:col-span-2"
            onClick={() => {
              setSaleResult(null);
              setCart([]);
              setProofUrl("");
              setProofName("");
              setReference("");
              setIdempotencyKey(null);
            }}
          >
            {"Start another sale"}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">{"New van sale"}</CardTitle>
          <p className="text-muted-foreground text-sm">{"Build one sale for a customer from your van stock."}</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="field-sale-customer">{"Customer"}</Label>
            <div className="relative">
              <Search className="text-muted-foreground pointer-events-none absolute top-3 left-3 h-4 w-4" />
              <Input
                id="field-sale-customer"
                value={customerSearch || selectedCustomer?.businessName || ""}
                onChange={(event) => {
                  setCustomerSearch(event.target.value);
                  setCustomerId("");
                  invalidateRequest();
                }}
                placeholder={"Search your customers"}
                className="h-11 pl-9"
                autoComplete="off"
              />
            </div>
            {customerSearch && (
              <div className="bg-card max-h-52 overflow-y-auto rounded-lg border">
                {filteredCustomers.length ? (
                  filteredCustomers.map((customer) => (
                    <button
                      key={customer.id}
                      type="button"
                      className="hover:bg-primary/5 flex min-h-11 w-full items-center justify-between border-b px-3 text-left text-sm last:border-0"
                      onClick={() => {
                        setCustomerId(customer.id);
                        setCustomerSearch("");
                        invalidateRequest();
                      }}
                    >
                      <span className="font-medium">
                        {customer.businessName}
                      </span>
                      {customer.balance !== "0" && (
                        <span className="text-muted-foreground text-xs">
                          {`Balance ETB ${formatFieldMoney(
                              fieldMoneyToCents(customer.balance),
                              locale
                            )}`}
                        </span>
                      )}
                    </button>
                  ))
                ) : (
                  <p className="text-muted-foreground p-3 text-sm">
                    {"No customers found for your route."}
                  </p>
                )}
              </div>
            )}
            {!customers.length && (
              <p className="text-muted-foreground text-sm">
                {"No customers found for your route."}
              </p>
            )}
          </div>

          {selectedCustomer && paymentMethod === "CREDIT" && (
            <div
              className={`rounded-lg border p-3 text-sm ${
                creditBlocked
                  ? "border-destructive/30 bg-destructive/5"
                  : "border-primary/20 bg-primary/5"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{"Credit eligibility"}</span>
                <Badge variant={creditBlocked ? "destructive" : "secondary"}>
                  {creditBlocked
                    ? "Credit unavailable"
                    : "Available"}
                </Badge>
              </div>
              <p className="text-muted-foreground mt-1">
                {`Balance ETB ${formatFieldMoney(selectedCustomerBalance, locale)} · Limit ${selectedCustomerLimit > 0
                      ? formatFieldMoney(selectedCustomerLimit, locale)
                      : t("noCreditLimit")}`}
              </p>
              {selectedCustomer.hasOverdueInvoices && (
                <p className="text-destructive mt-1">{"This customer has overdue invoices. Credit is blocked."}</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{"Add products"}</CardTitle>
          <div className="relative pt-2">
            <Search className="text-muted-foreground pointer-events-none absolute top-5 left-3 h-4 w-4" />
            <Input
              value={productSearch}
              onChange={(event) => setProductSearch(event.target.value)}
              placeholder={"Search van stock"}
              className="h-11 pl-9"
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          {!products.length ? (
            <TableEmptyState
              title={"No sellable stock in your van"}
              description={"Request stock from your store keeper to make a sale."}
              className="min-h-0 rounded-lg p-5"
            />
          ) : !filteredProducts.length ? (
            <TableEmptyState
              title={"No matching products."}
              className="min-h-0 rounded-lg p-5"
            />
          ) : (
            filteredProducts.map((product) => {
              const defaultUnit = product.units[0];
              const available = defaultUnit
                ? availableInUnit(product, defaultUnit)
                : 0;
              return (
                <div
                  key={product.id}
                  className="flex items-center justify-between gap-3 rounded-lg border p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{product.name}</p>
                    <p className="text-muted-foreground text-xs">
                      {available} {defaultUnit?.name ?? product.baseUnitName}
                      {product.earliestExpiry
                        ? ` · ${`FEFO from ${new Intl.DateTimeFormat(locale, {
                              dateStyle: "medium",
                            }).format(new Date(product.earliestExpiry))}`}`
                        : ""}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="border-primary/30 text-primary hover:bg-primary/10 h-11 w-11 shrink-0 rounded-full"
                    aria-label={`Add ${product.name}`}
                    disabled={
                      available < 1 ||
                      cart.some((line) => line.productId === product.id)
                    }
                    onClick={() => addProduct(product)}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              {`Sale items (${cart.length})`}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {!cartDetails.length ? (
              <p className="text-muted-foreground rounded-lg border border-dashed p-4 text-center text-sm">
                {"Add a product to start this sale."}
              </p>
            ) : (
              cartDetails.map(({ line, product, unit }) => {
                const maxQuantity = availableInUnit(product, unit);
                return (
                  <div
                    key={`${line.productId}-${line.unitId}`}
                    className="space-y-3 rounded-lg border p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium">{product.name}</p>
                        <p className="text-muted-foreground text-sm">
                          ETB {unit.defaultPrice} / {unit.name}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="text-muted-foreground hover:text-destructive h-9 w-9 shrink-0"
                        aria-label={`Remove ${product.name}`}
                        onClick={() => {
                          setCart((current) =>
                            current.filter((item) => item !== line)
                          );
                          invalidateRequest();
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <select
                        value={line.unitId}
                        onChange={(event) =>
                          changeUnit(line, event.target.value)
                        }
                        className="border-input bg-background h-11 min-w-32 rounded-md border px-3 text-sm"
                        aria-label={"Sellable unit"}
                      >
                        {product.units.map((option) => (
                          <option key={option.id} value={option.id}>
                            {option.name} · ETB {option.defaultPrice}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          className="h-11 w-11 rounded-full"
                          aria-label={"Decrease quantity"}
                          disabled={line.quantity <= 1}
                          onClick={() => changeQuantity(line, -1)}
                        >
                          <Minus className="h-4 w-4" />
                        </Button>
                        <span className="min-w-6 text-center font-semibold">
                          {line.quantity}
                        </span>
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          className="h-11 w-11 rounded-full"
                          aria-label={"Increase quantity"}
                          disabled={line.quantity >= maxQuantity}
                          onClick={() => changeQuantity(line, 1)}
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{"Payment method"}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ["CASH", Banknote, "cash"],
                  ["BANK_TRANSFER", Landmark, "bankTransfer"],
                  ["CREDIT", CreditCard, "credit"],
                ] as const
              ).map(([method, Icon, key]) => (
                <button
                  key={method}
                  type="button"
                  aria-pressed={paymentMethod === method}
                  onClick={() => {
                    setPaymentMethod(method);
                    invalidateRequest();
                  }}
                  className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg border p-2 text-xs font-medium transition-colors ${
                    paymentMethod === method
                      ? "border-primary bg-primary/5 text-primary"
                      : "border-border bg-card text-muted-foreground hover:bg-muted/70"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  {t(key)}
                </button>
              ))}
            </div>

            {paymentMethod === "BANK_TRANSFER" && (
              <div className="space-y-3 rounded-lg border p-3">
                <div className="space-y-1.5">
                  <Label htmlFor="field-bank-account">{"Deposit account"}</Label>
                  <select
                    id="field-bank-account"
                    value={bankAccountId}
                    onChange={(event) => {
                      setBankAccountId(event.target.value);
                      invalidateRequest();
                    }}
                    className="border-input bg-background h-11 w-full rounded-md border px-3 text-sm"
                    required
                  >
                    <option value="">{"Choose a bank account"}</option>
                    {bankAccounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.bankName ?? "Bank"} · {account.name}
                        {account.accountNumber
                          ? ` · ${account.accountNumber}`
                          : ""}
                      </option>
                    ))}
                  </select>
                  {!bankAccounts.length && (
                    <p className="text-destructive text-sm">
                      {"No active bank accounts are configured."}
                    </p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="field-transfer-reference">
                    {"Transfer reference"}
                  </Label>
                  <Input
                    id="field-transfer-reference"
                    value={reference}
                    onChange={(event) => {
                      setReference(event.target.value);
                      invalidateRequest();
                    }}
                    className="h-11"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="field-transfer-proof">
                    {"Transfer proof (image or PDF, up to 5 MB)"}
                  </Label>
                  <Input
                    id="field-transfer-proof"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    className="file:bg-primary/10 file:text-primary h-11 cursor-pointer file:mr-3 file:rounded-md file:border-0 file:px-3 file:py-1 file:text-sm file:font-medium"
                    onChange={(event) =>
                      void uploadProof(event.target.files?.[0])
                    }
                    disabled={uploading}
                    required={!proofUrl}
                  />
                  {uploading && (
                    <p className="text-muted-foreground text-sm">
                      {"Uploading proof…"}
                    </p>
                  )}
                  {proofName && (
                    <p className="text-primary flex items-center gap-2 text-sm">
                      <Upload className="h-4 w-4" />
                      {proofName}
                    </p>
                  )}
                </div>
              </div>
            )}

            {paymentMethod === "CREDIT" && creditBlocked && (
              <p className="border-destructive/30 bg-destructive/5 text-destructive rounded-lg border p-3 text-sm">
                {"Credit unavailable"}
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="border-primary/20">
          <CardContent className="space-y-2 p-4">
            <div className="text-muted-foreground flex justify-between text-sm">
              <span>{"Subtotal"}</span>
              <span>ETB {formatFieldMoney(totals.subtotalCents, locale)}</span>
            </div>
            <div className="text-muted-foreground flex justify-between text-sm">
              <span>{"VAT"}</span>
              <span>ETB {formatFieldMoney(totals.vatCents, locale)}</span>
            </div>
            {totals.deliveryCents > 0 && (
              <div className="text-muted-foreground flex justify-between text-sm">
                <span>{"Delivery fees"}</span>
                <span>
                  ETB {formatFieldMoney(totals.deliveryCents, locale)}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t pt-3 text-lg font-bold">
              <span>{"Total"}</span>
              <span className="text-primary">
                ETB {formatFieldMoney(totals.totalCents, locale)}
              </span>
            </div>
            <Button
              type="submit"
              disabled={
                busy ||
                uploading ||
                !customerId ||
                cart.length === 0 ||
                (paymentMethod === "CREDIT" && creditBlocked) ||
                (paymentMethod === "BANK_TRANSFER" &&
                  (!bankAccountId || !proofUrl))
              }
              className="mt-2 h-12 w-full text-base"
            >
              {busy ? "Recording sale…" : "Complete sale"}
            </Button>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
