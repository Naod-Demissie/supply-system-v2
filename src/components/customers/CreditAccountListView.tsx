"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { Plus, Phone, Eye, DollarSign, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/PageHeader";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { CollectPaymentDialog } from "./CollectPaymentDialog";
import { EditCreditCustomerDialog } from "./EditCreditCustomerDialog";
import { createCreditAccountAction } from "@/features/customers/actions";
import { TableFilterToolbar } from "@/components/shared/TableFilterToolbar";
import { TableSelectFilter } from "@/components/shared/TableSelectFilter";
import { TablePagination } from "@/components/shared/TablePagination";
import { PhoneInput } from "@/components/shared/PhoneInput";
import { useUrlTableControls } from "@/components/shared/useUrlTableControls";
import { TableRowActions } from "@/components/shared/TableRowActions";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { TableSortHeader } from "@/components/shared/TableSortHeader";
import { useUrlTableSort } from "@/components/shared/useUrlTableSort";

export interface CreditAccountRow {
  id: string;
  name: string;
  phone?: string | null;
  balance: string | number;
  createdAt: Date | string;
}

export interface CreditAccountListViewProps {
  accounts: CreditAccountRow[];
  warehouseId: string;
  totalCount: number;
  page: number;
  pageSize: number;
  totalOutstanding: string;
  accountCount: number;
  accountsWithDebt: number;
  locale?: "en" | "am";
}

export function CreditAccountListView({
  accounts,
  warehouseId,
  totalCount,
  page,
  pageSize,
  totalOutstanding,
  accountCount,
  accountsWithDebt,
  locale = "en",
}: CreditAccountListViewProps) {
  const router = useRouter();
  const { sortBy, sortDirection, changeSort } = useUrlTableSort();

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [collectAccount, setCollectAccount] = useState<CreditAccountRow | null>(
    null
  );
  const [editAccount, setEditAccount] = useState<CreditAccountRow | null>(null);

  // New account form
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [isPending, startTransition] = useTransition();
  const {
    search,
    getFilterValue,
    isPending: isFiltering,
    updateFilters,
    resetFilters,
    changePage,
    changePageSize,
  } = useUrlTableControls(["search", "balanceStatus"]);
  const balanceStatus = getFilterValue("balanceStatus");

  const handleCreate = () => {
    if (!name.trim()) {
      toast.error("Customer name is required");
      return;
    }

    startTransition(async () => {
      const res = await createCreditAccountAction({
        warehouseId,
        name: name.trim(),
        phone: phone.trim() || undefined,
      });

      if (!res?.data?.account) {
        toast.error(res?.serverError || "Failed to create customer credit account.");
        return;
      }

      toast.success("Credit account created successfully.");
      setCreateModalOpen(false);
      setName("");
      setPhone("");
      router.refresh();
    });
  };

  return (
    <div className="w-full space-y-6">
      <PageHeader
        title={"Customer Credit Accounts"}
        description={"Manage customer credit accounts, track debt, and collect payments."}
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
              {"Total Credit Outstanding"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-bold">
              ETB {Number(totalOutstanding).toFixed(2)}
            </div>
            <p className="text-muted-foreground mt-1 text-xs">
              {accountsWithDebt} {"Accounts with Balance"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
              {"Total Customers"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-bold">{accountCount}</div>
            <p className="text-muted-foreground mt-1 text-xs">
              {"Active Accounts"}
            </p>
          </CardContent>
        </Card>
      </div>

      <TableFilterToolbar
        search={search}
        onSearchChange={(value) =>
          updateFilters({ search: value.trim() ? value : null })
        }
        searchPlaceholder={"Search customers by name or phone..."}
        isFiltered={Boolean(search || balanceStatus !== "ALL")}
        resetLabel={"Clear filters"}
        onReset={resetFilters}
        isLoading={isFiltering}
        actionComponent={
          <Button
            type="button"
            size="sm"
            onClick={() => setCreateModalOpen(true)}
            className="w-full font-medium sm:w-auto"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            {"New Credit Customer"}
          </Button>
        }
      >
        <TableSelectFilter
          label={"Balance"}
          value={balanceStatus}
          options={[
            { value: "ALL", label: "All balances" },
            { value: "OWING", label: "With balance due" },
            { value: "SETTLED", label: "Settled" },
          ]}
          onValueChange={(value) =>
            updateFilters({
              balanceStatus: value === "ALL" ? null : value,
            })
          }
        />
      </TableFilterToolbar>

      {/* Desktop Accounts Table */}
      <div className="hidden md:block bg-card overflow-x-auto rounded-lg border shadow-xs">
        <Table className="min-w-[600px]">
          <TableHeader>
            <TableRow>
              <TableHead className="text-xs font-semibold">
                <TableSortHeader field="name" title={"Customer Name"} activeField={sortBy} direction={sortDirection} onSort={changeSort} />
              </TableHead>
              <TableHead className="text-xs font-semibold whitespace-nowrap">
                <TableSortHeader field="phone" title={"Phone Number"} activeField={sortBy} direction={sortDirection} onSort={changeSort} />
              </TableHead>
              <TableHead className="text-right text-xs font-semibold whitespace-nowrap">
                <TableSortHeader field="balance" title={"Balance Due"} activeField={sortBy} direction={sortDirection} onSort={changeSort} />
              </TableHead>
              <TableHead className="text-right text-xs font-semibold whitespace-nowrap">
                {"Actions"}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {accounts.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={4}
                  className="p-0"
                >
                  <TableEmptyState description={"No credit accounts found."} />
                </TableCell>
              </TableRow>
            ) : (
              accounts.map((account) => {
                const bal = parseFloat(account.balance.toString());

                return (
                  <TableRow
                    key={account.id}
                    className="hover:bg-muted/40 transition-colors"
                  >
                    <TableCell className="text-xs font-medium">
                      <Link
                        href={`/${locale}/customers/${account.id}`}
                        className="text-primary font-semibold hover:underline"
                      >
                        {account.name}
                      </Link>
                    </TableCell>

                    <TableCell className="text-muted-foreground text-xs whitespace-nowrap">
                      {account.phone ? (
                        <span className="flex items-center gap-1 font-mono">
                          <Phone className="h-3 w-3" />
                          {account.phone}
                        </span>
                      ) : (
                        "—"
                      )}
                    </TableCell>

                    <TableCell className="text-right text-xs whitespace-nowrap">
                      <span
                        className={`font-mono font-bold ${
                          bal > 0 ? "text-rose-600" : "text-emerald-600"
                        }`}
                      >
                        ETB {bal.toFixed(2)}
                      </span>
                    </TableCell>

                    <TableCell className="text-right whitespace-nowrap">
                      <TableRowActions>
                        {bal > 0 && (
                          <DropdownMenuItem
                            onClick={() => setCollectAccount(account)}
                          >
                            <DollarSign />
                            {"Collect Payment"}
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                          onClick={() => setEditAccount(account)}
                        >
                          <Pencil />
                          {"Edit Customer"}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => router.push(`/${locale}/customers/${account.id}`)}
                        >
                          <Eye />
                          {"View"}
                        </DropdownMenuItem>
                      </TableRowActions>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Mobile Card View (down to 360px) */}
      <div className="md:hidden space-y-3">
        {accounts.length === 0 ? (
          <TableEmptyState description={"No credit accounts found."} />
        ) : (
          accounts.map((account) => {
            const bal = parseFloat(account.balance.toString());
            return (
              <div
                key={account.id}
                className="relative bg-card space-y-3 rounded-lg border p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2 pr-9">
                  <div>
                    <Link
                      href={`/${locale}/customers/${account.id}`}
                      className="font-bold text-base hover:text-primary transition-colors block"
                    >
                      {account.name}
                    </Link>
                    {account.phone && (
                      <div className="flex items-center gap-1 text-xs text-muted-foreground font-mono mt-0.5">
                        <Phone className="h-3 w-3" />
                        {account.phone}
                      </div>
                    )}
                  </div>
                </div>

                <div className="absolute top-3.5 right-3">
                  <TableRowActions>
                    {bal > 0 && (
                      <DropdownMenuItem onClick={() => setCollectAccount(account)}>
                        <DollarSign />
                        {"Collect Payment"}
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem onClick={() => setEditAccount(account)}>
                      <Pencil />
                      {"Edit Customer"}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => router.push(`/${locale}/customers/${account.id}`)}>
                      <Eye />
                      {"View"}
                    </DropdownMenuItem>
                  </TableRowActions>
                </div>

                <div className="bg-muted/30 flex items-center justify-between rounded p-2.5 text-xs">
                  <div className="text-muted-foreground text-[10px] uppercase font-semibold">
                    {"Balance Due"}
                  </div>
                  <div
                    className={`font-mono text-sm font-bold ${
                      bal > 0 ? "text-rose-600" : "text-emerald-600"
                    }`}
                  >
                    ETB {bal.toFixed(2)}
                  </div>
                </div>

                <div className="flex flex-col gap-2 border-t pt-2 sm:flex-row">
                  <Link href={`/${locale}/customers/${account.id}`} className="flex-1">
                    <Button variant="outline" size="sm" className="w-full text-xs font-semibold gap-1">
                      <Eye className="h-3.5 w-3.5" />
                      {"View"}
                    </Button>
                  </Link>
                  {bal > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 text-xs font-semibold gap-1"
                      onClick={() => setCollectAccount(account)}
                    >
                      <DollarSign className="h-3.5 w-3.5 text-emerald-600" />
                      {"Collect Payment"}
                    </Button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
      <TablePagination
        page={page}
        pageSize={pageSize}
        totalCount={totalCount}
        isLoading={isFiltering}
        onPageChange={changePage}
        onPageSizeChange={changePageSize}
      />

      {/* Collect Payment Dialog */}
      {collectAccount && (
        <CollectPaymentDialog
          open={!!collectAccount}
          onOpenChange={(open) => !open && setCollectAccount(null)}
          account={collectAccount}
          onSuccess={() => router.refresh()}
        />
      )}

      {/* Edit Customer Dialog */}
      {editAccount && (
        <EditCreditCustomerDialog
          open={!!editAccount}
          onOpenChange={(open) => !open && setEditAccount(null)}
          account={editAccount}
          onSuccess={() => router.refresh()}
        />
      )}

      {/* Create Account Modal */}
      <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{"Add New Credit Customer"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2 text-xs">
            <div>
              <Label htmlFor="credit-account-name" className="text-xs" required>{"Customer Name"}</Label>
              <Input
                id="credit-account-name"
                placeholder="e.g. Almaz Bekele"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 h-9 text-xs"
              />
            </div>
            <div>
              <Label htmlFor="credit-account-phone" className="text-xs">
                {"Phone Number"}
              </Label>
              <PhoneInput
                id="credit-account-phone"
                ariaLabel={"Phone Number"}
                value={phone}
                onChange={setPhone}
                className="mt-1 h-9 text-xs"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              size="sm"
              onClick={handleCreate}
              disabled={isPending}
            >
              {isPending ? "Saving..." : "Save"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCreateModalOpen(false)}
              disabled={isPending}
            >
              {"Cancel"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
