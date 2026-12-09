"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Can } from "@/components/shared/Can";
import { toggleSupplierActiveAction } from "@/features/purchasing/actions";
import { toast } from "sonner";
import { Plus, Building2, Phone, Mail, Edit2, Power, Wallet, Eye } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TableFilterToolbar } from "@/components/shared/TableFilterToolbar";
import { TableSelectFilter } from "@/components/shared/TableSelectFilter";
import { TablePagination } from "@/components/shared/TablePagination";
import { useUrlTableControls } from "@/components/shared/useUrlTableControls";
import { TableRowActions } from "@/components/shared/TableRowActions";
import { TableEmptyState } from "@/components/shared/TableEmptyState";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { TableSortHeader } from "@/components/shared/TableSortHeader";
import { useUrlTableSort } from "@/components/shared/useUrlTableSort";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { parseSupplierAddressAndAccounts } from "@/lib/constants/supplier-accounts";

export interface SupplierItem {
  id: string;
  name: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  tin: string | null;
  address: string | null;
  paymentTermsDays: number | null;
  isActive: boolean;
  _count?: {
    purchaseOrders: number;
    goodsReceipts: number;
    invoices: number;
  };
}

export function SupplierListView({
  suppliers,
  totalCount,
  page,
  pageSize,
}: {
  suppliers: SupplierItem[];
  totalCount: number;
  page: number;
  pageSize: number;
}) {
  const { sortBy, sortDirection, changeSort } = useUrlTableSort();
  const router = useRouter();

  const {
    search,
    getFilterValue,
    isPending,
    updateFilters,
    resetFilters,
    changePage,
    changePageSize,
  } = useUrlTableControls(["search", "status"]);
  const statusFilter = getFilterValue("status");
  const [supplierToDeactivate, setSupplierToDeactivate] = useState<SupplierItem | null>(null);
  const [isDeactivating, setIsDeactivating] = useState(false);

  const handleToggleActive = async (id: string) => {
    try {
      await toggleSupplierActiveAction({ id });
      toast.success("Supplier status updated");
      router.refresh();
    } catch {
      toast.error("Failed to update status");
    }
  };

  return (
    <div className="space-y-4">
      <TableFilterToolbar
        search={search}
        onSearchChange={(value) =>
          updateFilters({ search: value.trim() ? value : null })
        }
        searchPlaceholder={"Search purchasing records..."}
        isFiltered={Boolean(search || statusFilter !== "ALL")}
        resetLabel={"Clear filters"}
        onReset={resetFilters}
        isLoading={isPending}
        actionComponent={
          <Can permission="supplier:manage">
            <Link href="/purchasing/suppliers/new" className="w-full sm:w-auto">
              <Button className="w-full gap-2 sm:w-auto">
                <Plus className="h-4 w-4" />
                <span>{"Add Supplier"}</span>
              </Button>
            </Link>
          </Can>
        }
      >
        <TableSelectFilter
          label={"Status"}
          value={statusFilter}
          options={[
            { value: "ALL", label: "All statuses" },
            { value: "ACTIVE", label: "Active" },
            { value: "INACTIVE", label: "Inactive" },
          ]}
          onValueChange={(value) =>
            updateFilters({ status: value === "ALL" ? null : value })
          }
        />
      </TableFilterToolbar>

      {/* Desktop Table View */}
      <div className="border-border bg-card hidden overflow-hidden rounded-md border md:block">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-border text-muted-foreground border-b text-left font-medium">
            <tr>
              <th className="p-3 pl-4"><TableSortHeader field="name" title={"Supplier Name"} activeField={sortBy} direction={sortDirection} onSort={changeSort} /></th>
              <th className="p-3"><TableSortHeader field="contactPerson" title={"Contact Person"} activeField={sortBy} direction={sortDirection} onSort={changeSort} /></th>
              <th className="p-3">
                {"Phone Number"} / {"Email Address"}
              </th>
              <th className="p-3"><TableSortHeader field="paymentTerms" title={"Payment Terms (Days)"} activeField={sortBy} direction={sortDirection} onSort={changeSort} /></th>
              <th className="p-3"><TableSortHeader field="status" title={"Status"} activeField={sortBy} direction={sortDirection} onSort={changeSort} /></th>
              <th className="p-3 pr-4 text-right">{"Actions"}</th>
            </tr>
          </thead>
          <tbody className="divide-border divide-y">
            {suppliers.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="p-0"
                >
                  <TableEmptyState />
                </td>
              </tr>
            ) : (
              suppliers.map((s) => (
                <tr key={s.id} className="hover:bg-muted/30 transition-colors">
                  <td className="p-3 pl-4">
                    <Link
                      href={`/purchasing/suppliers/${s.id}`}
                      className="text-foreground font-semibold hover:underline hover:text-primary transition-colors"
                    >
                      {s.name}
                    </Link>
                    <div className="flex flex-wrap items-center gap-2 mt-0.5">
                      {s.tin && (
                        <span className="text-muted-foreground text-xs font-mono">
                          TIN: {s.tin}
                        </span>
                      )}
                      {(() => {
                        const parsed = parseSupplierAddressAndAccounts(s.address);
                        if (parsed.accounts.length === 0) return null;
                        return (
                          <span className="inline-flex items-center gap-1 rounded-full bg-muted/70 px-1.5 py-0.5 text-[10px] text-muted-foreground font-medium">
                            <Wallet className="size-2.5 text-primary" />
                            {parsed.accounts.length} {parsed.accounts.length === 1 ? "account" : "accounts"}
                          </span>
                        );
                      })()}
                    </div>
                  </td>
                  <td className="text-muted-foreground p-3">
                    {s.contactPerson || "—"}
                  </td>
                  <td className="p-3">
                    {s.phone && (
                      <div className="flex items-center gap-1.5 text-xs">
                        <Phone className="text-muted-foreground h-3.5 w-3.5" />
                        <span>{s.phone}</span>
                      </div>
                    )}
                    {s.email && (
                      <div className="text-muted-foreground mt-0.5 flex items-center gap-1.5 text-xs">
                        <Mail className="h-3.5 w-3.5" />
                        <span>{s.email}</span>
                      </div>
                    )}
                  </td>
                  <td className="text-muted-foreground p-3">
                    {s.paymentTermsDays ?? 30} days
                  </td>
                  <td className="p-3">
                    <Badge variant={s.isActive ? "default" : "secondary"}>
                      {s.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </td>
                  <td className="p-3 pr-4 text-right">
                    <Can permission="supplier:manage">
                      <TableRowActions>
                        <DropdownMenuItem
                          onClick={() => router.push(`/purchasing/suppliers/${s.id}`)}
                        >
                          <Eye className="h-4 w-4" />
                          <span>{"View"}</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => router.push(`/purchasing/suppliers/${s.id}/edit`)}
                        >
                          <Edit2 className="h-4 w-4" />
                          <span>{"Edit"}</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant={s.isActive ? "destructive" : "default"}
                          onClick={() => {
                            if (s.isActive) {
                              setSupplierToDeactivate(s);
                            } else {
                              handleToggleActive(s.id);
                            }
                          }}
                        >
                          <Power />
                          {s.isActive
                            ? "Deactivate"
                            : "Activate"}
                        </DropdownMenuItem>
                      </TableRowActions>
                    </Can>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Card List (360px compatible) */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {suppliers.length === 0 ? (
          <TableEmptyState />
        ) : (
          suppliers.map((s) => (
            <div
              key={s.id}
              className="border-border bg-card space-y-3 rounded-lg border p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <Link
                    href={`/purchasing/suppliers/${s.id}`}
                    className="text-foreground flex items-center gap-2 font-semibold hover:underline hover:text-primary"
                  >
                    <Building2 className="text-primary h-4 w-4 shrink-0" />
                    <span>{s.name}</span>
                  </Link>
                  <div className="flex flex-wrap items-center gap-2">
                    {s.tin && (
                      <div className="text-muted-foreground text-xs font-mono">
                        TIN: {s.tin}
                      </div>
                    )}
                    {(() => {
                      const parsed = parseSupplierAddressAndAccounts(s.address);
                      if (parsed.accounts.length === 0) return null;
                      return (
                        <span className="inline-flex items-center gap-1 rounded-full bg-muted/70 px-1.5 py-0.5 text-[10px] text-muted-foreground font-medium">
                          <Wallet className="size-2.5 text-primary" />
                          {parsed.accounts.length} {parsed.accounts.length === 1 ? "account" : "accounts"}
                        </span>
                      );
                    })()}
                  </div>
                </div>
                <Badge variant={s.isActive ? "default" : "secondary"}>
                  {s.isActive ? "Active" : "Inactive"}
                </Badge>
              </div>

              <div className="text-muted-foreground grid grid-cols-1 gap-1.5 text-xs">
                {s.contactPerson && (
                  <div>
                    Contact:{" "}
                    <span className="text-foreground">{s.contactPerson}</span>
                  </div>
                )}
                {s.phone && (
                  <div className="flex items-center gap-1.5">
                    <Phone className="h-3 w-3" />
                    <span>{s.phone}</span>
                  </div>
                )}
                {s.email && (
                  <div className="flex items-center gap-1.5">
                    <Mail className="h-3 w-3" />
                    <span>{s.email}</span>
                  </div>
                )}
                <div>
                  Terms:{" "}
                  <span className="text-foreground">
                    {s.paymentTermsDays ?? 30} days
                  </span>
                </div>
              </div>

              <Can permission="supplier:manage">
                <div className="border-border grid w-full grid-cols-1 gap-2 border-t pt-2 sm:grid-cols-3">
                  <Link
                    href={`/purchasing/suppliers/${s.id}`}
                    className="w-full"
                  >
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full justify-center gap-1.5"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>{"View"}</span>
                    </Button>
                  </Link>
                  <Link
                    href={`/purchasing/suppliers/${s.id}/edit`}
                    className="w-full"
                  >
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full justify-center gap-1.5"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      <span>{"Edit"}</span>
                    </Button>
                  </Link>
                  <Button
                    variant={s.isActive ? "ghost" : "outline"}
                    size="sm"
                    onClick={() => {
                      if (s.isActive) {
                        setSupplierToDeactivate(s);
                      } else {
                        handleToggleActive(s.id);
                      }
                    }}
                    className="w-full justify-center gap-1.5"
                  >
                    <Power className="h-3.5 w-3.5" />
                    <span>{s.isActive ? "Deactivate" : "Activate"}</span>
                  </Button>
                </div>
              </Can>
            </div>
          ))
        )}
      </div>

      <TablePagination
        page={page}
        pageSize={pageSize}
        totalCount={totalCount}
        isLoading={isPending}
        onPageChange={changePage}
        onPageSizeChange={changePageSize}
      />

      <ConfirmDialog
        open={Boolean(supplierToDeactivate)}
        onOpenChange={(open) => !open && setSupplierToDeactivate(null)}
        title={`${"Deactivate"} ${supplierToDeactivate?.name}`}
        description={"Are you sure you want to proceed?"}
        confirmText={"Deactivate"}
        cancelText={"Cancel"}
        variant="default"
        isLoading={isDeactivating}
        onConfirm={async () => {
          if (supplierToDeactivate) {
            setIsDeactivating(true);
            try {
              await handleToggleActive(supplierToDeactivate.id);
            } finally {
              setIsDeactivating(false);
              setSupplierToDeactivate(null);
            }
          }
        }}
      />
    </div>
  );
}
