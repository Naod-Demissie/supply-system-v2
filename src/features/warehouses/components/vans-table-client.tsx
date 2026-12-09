"use client";

import React, { useState } from "react";
import { DataTable, Column } from "@/components/shared/DataTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { TableRowActions } from "@/components/shared/TableRowActions";
import { Can } from "@/components/shared/Can";
import { StaffAvatar } from "@/components/shared/StaffAvatar";
import { createVanAction, updateVanAction } from "../actions";
import type { WarehouseItem } from "./warehouses-table-client";
import { Truck, UserCheck, Pencil, Plus, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { generateHumanIdentifier } from "@/lib/human-identifiers";

export interface SalesRepOption {
  id: string;
  name: string;
  email: string;
  photoUrl?: string | null;
}

interface VansTableClientProps {
  vans: WarehouseItem[];
  salesReps: SalesRepOption[];
  canCreate?: boolean;
}

export function VansTableClient({
  vans,
  salesReps,
}: VansTableClientProps) {
  const router = useRouter();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingVan, setEditingVan] = useState<WarehouseItem | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [ownerUserId, setOwnerUserId] = useState<string>("__none__");
  const [isActive, setIsActive] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const openCreateDialog = () => {
    setEditingVan(null);
    setName("");
    setCode("");
    setOwnerUserId("__none__");
    setIsActive(true);
    setDialogOpen(true);
  };

  const openEditDialog = (van: WarehouseItem) => {
    setEditingVan(van);
    setName(van.name);
    setCode(van.code);
    setOwnerUserId(van.ownerUserId || "__none__");
    setIsActive(van.isActive);
    setDialogOpen(true);
  };

  const handleGenerateCode = () => {
    const generated = generateHumanIdentifier("warehouse").replace(/^WH/, "VAN-");
    setCode(generated.slice(0, 16));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const payload = {
        name: name.trim(),
        code: code.trim().toUpperCase(),
        ownerUserId: ownerUserId === "__none__" ? "" : ownerUserId,
        isActive,
      };

      const res = editingVan
        ? await updateVanAction({ ...payload, id: editingVan.id })
        : await createVanAction(payload);

      if (res?.serverError) {
        toast.error(res.serverError);
        return;
      }
      if (res?.validationErrors) {
        const firstErr = Object.values(res.validationErrors).flat()[0];
        toast.error(typeof firstErr === "string" ? firstErr : "Failed to save van.");
        return;
      }

      toast.success(editingVan ? "Van updated successfully." : "Van created successfully.");
      setDialogOpen(false);
      router.refresh();
    } catch {
      toast.error("Failed to save van.");
    } finally {
      setIsSaving(false);
    }
  };

  const selectedRep =
    ownerUserId === "__none__"
      ? null
      : salesReps.find((r) => r.id === ownerUserId) ?? null;

  const columns: Column<WarehouseItem>[] = [
    {
      key: "name",
      header: "Van Name",
      sortValue: (van) => van.name,
      cell: (van) => (
        <div className="flex flex-col">
          <span className="font-semibold text-foreground flex items-center gap-1.5">
            <Truck className="h-4 w-4 text-primary shrink-0" />
            {van.name}
          </span>
          <span className="text-xs font-mono text-muted-foreground">{van.code}</span>
        </div>
      ),
    },
    {
      key: "assignedRep",
      header: "Assigned Sales Rep",
      sortValue: (van) => van.ownerUser?.name ?? "",
      cell: (van) => (
        <span className="inline-flex items-center gap-2 text-xs text-foreground">
          {van.ownerUser ? (
            <>
              <StaffAvatar
                name={van.ownerUser.name}
                photoUrl={van.ownerUser.photoUrl}
                size="xs"
              />
              <span>{van.ownerUser.name}</span>
            </>
          ) : (
            <>
              <UserCheck className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-muted-foreground italic">{"Unassigned"}</span>
            </>
          )}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (van) => (van.isActive ? 1 : 0),
      cell: (van) => (
        <Badge variant={van.isActive ? "outline" : "secondary"}>
          {van.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      cell: (van) => (
        <Can permission="warehouse:update">
          <TableRowActions>
            <DropdownMenuItem onClick={() => openEditDialog(van)}>
              <Pencil className="mr-2 h-4 w-4" />
              {"Edit"}
            </DropdownMenuItem>
          </TableRowActions>
        </Can>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Can permission="warehouse:create">
          <Button type="button" size="sm" onClick={openCreateDialog} className="w-full sm:w-auto">
            <Plus className="mr-1.5 h-4 w-4" />
            {"New Van"}
          </Button>
        </Can>
      </div>

      <DataTable
        data={vans}
        columns={columns}
        keyExtractor={(van) => van.id}
        renderMobileCard={(van) => (
          <div className="space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <h4 className="font-semibold text-base text-foreground flex items-center gap-1.5">
                  <Truck className="h-4 w-4 text-primary shrink-0" />
                  {van.name}
                </h4>
                <span className="font-mono text-xs text-muted-foreground">{van.code}</span>
              </div>
              <Badge variant={van.isActive ? "outline" : "secondary"}>
                {van.isActive ? "Active" : "Inactive"}
              </Badge>
            </div>
            <div className="text-xs text-muted-foreground flex items-center gap-2">
              {van.ownerUser ? (
                <>
                  <StaffAvatar
                    name={van.ownerUser.name}
                    photoUrl={van.ownerUser.photoUrl}
                    size="xs"
                  />
                  <span>{van.ownerUser.name}</span>
                </>
              ) : (
                <>
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>{"Unassigned"}</span>
                </>
              )}
            </div>
            <div className="flex items-center justify-end border-t pt-2">
              <Can permission="warehouse:update">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => openEditDialog(van)}
                >
                  <Pencil className="size-4" />
                  {"Edit"}
                </Button>
              </Can>
            </div>
          </div>
        )}
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingVan ? "Edit Van" : "New Van"}</DialogTitle>
            <DialogDescription>{"Create or update a sales van and optionally assign it to a sales rep."}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="van-name" required>
                {"Van Name"}
              </Label>
              <Input
                id="van-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Isuzu NPR - Bole"
                required
                disabled={isSaving}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="van-code" required>
                {"Van Code"}
              </Label>
              <div className="flex gap-2">
                <Input
                  id="van-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="VAN-01"
                  required
                  disabled={isSaving}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleGenerateCode}
                  disabled={isSaving}
                  className="shrink-0"
                >
                  <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                  {"Generate ID"}
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="van-rep">{"Assigned Sales Rep"}</Label>
              <Select
                value={ownerUserId}
                onValueChange={(val) => val && setOwnerUserId(val)}
                disabled={isSaving}
              >
                <SelectTrigger id="van-rep" className="w-full">
                  <SelectValue>
                    {selectedRep ? (
                      <span className="flex items-center gap-2">
                        <StaffAvatar
                          name={selectedRep.name}
                          photoUrl={selectedRep.photoUrl}
                          size="xs"
                        />
                        <span>{selectedRep.name}</span>
                      </span>
                    ) : (
                      "Unassigned"
                    )}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">{"Unassigned"}</SelectItem>
                  {salesReps.map((rep) => (
                    <SelectItem key={rep.id} value={rep.id}>
                      <span className="flex items-center gap-2">
                        <StaffAvatar
                          name={rep.name}
                          photoUrl={rep.photoUrl}
                          size="xs"
                        />
                        <span>{rep.name}</span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <Label htmlFor="van-active">{"Active"}</Label>
                <p className="text-xs text-muted-foreground">{"Inactive vans cannot be used for field sales or stock issues."}</p>
              </div>
              <Switch
                id="van-active"
                checked={isActive}
                onCheckedChange={setIsActive}
                disabled={isSaving}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={isSaving}
              >
                {"Cancel"}
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving ? "Saving..." : editingVan ? "Save Van" : "Create Van"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
