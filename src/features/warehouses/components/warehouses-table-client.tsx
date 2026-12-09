"use client";

import React from "react";
import { DataTable, Column } from "@/components/shared/DataTable";
import { Badge } from "@/components/ui/badge";
import { formatEthiopianAddress, formatEthiopianPhone } from "@/lib/constants/ethiopia";
import { Building, Phone, MapPin, Users, Pencil } from "lucide-react";
import Link from "next/link";
import { Can } from "@/components/shared/Can";
import { Button } from "@/components/ui/button";
import { TableRowActions } from "@/components/shared/TableRowActions";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useUrlTableSort } from "@/components/shared/useUrlTableSort";

export interface WarehouseItem {
  id: string;
  name: string;
  code: string;
  kind?: "WAREHOUSE" | "VAN";
  ownerUserId?: string | null;
  ownerUser?: {
    id: string;
    name: string;
    email: string;
    photoUrl?: string | null;
  } | null;
  phone: string | null;
  email: string | null;
  region: string;
  zone: string | null;
  woreda: string | null;
  kebele: string | null;
  streetAddress: string | null;
  isActive: boolean;
  createdAt: Date;
  _count: {
    userWarehouses: number;
  };
}

export function WarehousesTableClient({
  warehouses,
  locale,
}: {
  warehouses: WarehouseItem[];
  locale: string;
}) {
  const { sortBy, sortDirection, changeSort } = useUrlTableSort();

  const columns: Column<WarehouseItem>[] = [
    {
      key: "name",
      header: "Warehouse Name",
      sortValue: (warehouse) => warehouse.name,
      cell: (b) => (
        <div className="flex flex-col">
          <span className="font-semibold text-foreground flex items-center gap-1.5">
            <Building className="h-4 w-4 text-primary shrink-0" />
            {b.name}
          </span>
          <span className="text-xs font-mono text-muted-foreground">{b.code}</span>
        </div>
      ),
    },
    {
      key: "location",
      header: "Location",
      sortValue: (warehouse) => `${warehouse.region} ${warehouse.zone ?? ""} ${warehouse.woreda ?? ""} ${warehouse.kebele ?? ""} ${warehouse.streetAddress ?? ""}`,
      cell: (b) => (
        <div className="text-xs text-muted-foreground max-w-xs truncate">
          <MapPin className="inline mr-1 h-3.5 w-3.5 text-muted-foreground/70" />
          {formatEthiopianAddress({
            region: b.region,
            zone: b.zone,
            woreda: b.woreda,
            kebele: b.kebele,
            street: b.streetAddress,
          }, locale)}
        </div>
      ),
    },
    {
      key: "phone",
      header: "Phone",
      sortValue: (warehouse) => warehouse.phone ?? "",
      cell: (b) => (
        <span className="text-xs text-muted-foreground font-mono">
          {b.phone ? (
            <>
              <Phone className="inline mr-1 h-3 w-3 text-muted-foreground/70" />
              {formatEthiopianPhone(b.phone)}
            </>
          ) : (
            "—"
          )}
        </span>
      ),
    },
    {
      key: "users",
      header: "Assigned Users",
      sortValue: (warehouse) => warehouse._count.userWarehouses,
      cell: (b) => (
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <Users className="h-3.5 w-3.5" />
          {b._count.userWarehouses}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (warehouse) => warehouse.isActive ? 1 : 0,
      cell: (b) => (
        <Badge variant={b.isActive ? "outline" : "secondary"}>
          {b.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      cell: (b) => (
        <Can permission="warehouse:update">
          <TableRowActions>
            <DropdownMenuItem render={<Link href={`/warehouses/${b.id}/edit`} />}>
              <Pencil />
              {"Edit"}
            </DropdownMenuItem>
          </TableRowActions>
        </Can>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={warehouses}
      keyExtractor={(b) => b.id}
      renderMobileCard={(b) => (
        <div className="space-y-3">
          <div className="flex items-start justify-between">
            <div>
              <h4 className="font-semibold text-base text-foreground flex items-center gap-1.5">
                <Building className="h-4 w-4 text-primary shrink-0" />
                {b.name}
              </h4>
              <span className="font-mono text-xs text-muted-foreground">{b.code}</span>
            </div>
            <Badge variant={b.isActive ? "outline" : "secondary"}>
              {b.isActive ? "Active" : "Inactive"}
            </Badge>
          </div>

          <div className="text-xs text-muted-foreground space-y-1">
            <div>
              <MapPin className="inline mr-1 h-3.5 w-3.5" />
              {formatEthiopianAddress({
                region: b.region,
                zone: b.zone,
                woreda: b.woreda,
                kebele: b.kebele,
                street: b.streetAddress,
              }, locale)}
            </div>
            {b.phone && (
              <div>
                <Phone className="inline mr-1 h-3.5 w-3.5" />
                {formatEthiopianPhone(b.phone)}
              </div>
            )}
            <div>
              <Users className="inline mr-1 h-3.5 w-3.5" />
              {b._count.userWarehouses} assigned staff
            </div>
          </div>

          <div className="flex items-center justify-end border-t pt-2">
            <Can permission="warehouse:update">
              <Link href={`/warehouses/${b.id}/edit`}>
                <Button type="button" variant="outline" size="sm" className="gap-1.5">
                  <Pencil className="size-4" />
                  {"Edit"}
                </Button>
              </Link>
            </Can>
          </div>
        </div>
      )}
      sorting={sortBy ? { field: sortBy, direction: sortDirection } : undefined}
      onSort={changeSort}
    />
  );
}
