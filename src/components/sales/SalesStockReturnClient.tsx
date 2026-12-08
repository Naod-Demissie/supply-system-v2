"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createStockReturnAction } from "@/features/field-workflow/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { TableEmptyState } from "@/components/shared/TableEmptyState";

export function SalesStockReturnClient({
  warehouses,
  batches,
}: {
  warehouses: Array<{ id: string; name: string; code: string }>;
  batches: Array<{
    id: string;
    productName: string;
    batchNumber: string;
    quantityOnHand: number;
  }>;
}) {
  const router = useRouter();
  const [warehouseId, setWarehouseId] = useState(warehouses[0]?.id ?? "");
  const [batchId, setBatchId] = useState(batches[0]?.id ?? "");
  const [qty, setQty] = useState("1");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const selectedWarehouse = warehouses.find((warehouse) => warehouse.id === warehouseId);
  const selectedBatch = batches.find((b) => b.id === batchId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchId) return;
    setBusy(true);
    try {
      const res = await createStockReturnAction({
        warehouseId,
        notes,
        items: [{ batchId, declaredQty: Number(qty) || 1 }],
      });
      if (res?.serverError) {
        toast.error(res.serverError);
        return;
      }
      toast.success("Stock return submitted");
      router.push("/inventory/issues?tab=returns");
      router.refresh();
    } catch {
      toast.error("Failed to submit stock return");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Return Van Stock to Warehouse</CardTitle>
      </CardHeader>
      <CardContent>
        {batches.length === 0 ? (
          <TableEmptyState title="No stock in van to return." />
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Destination Warehouse</Label>
              <Select value={warehouseId} onValueChange={(v) => setWarehouseId(v ?? "")}>
                <SelectTrigger>
                  <SelectValue>
                    {selectedWarehouse
                      ? `${selectedWarehouse.name} (${selectedWarehouse.code})`
                      : ""}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {warehouses.map((w) => (
                    <SelectItem key={w.id} value={w.id}>
                      {w.name} ({w.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Van Stock Batch</Label>
              <Select value={batchId} onValueChange={(v) => setBatchId(v ?? "")}>
                <SelectTrigger>
                  <SelectValue>
                    {selectedBatch
                      ? `${selectedBatch.productName} — ${selectedBatch.batchNumber} (Avail: ${selectedBatch.quantityOnHand})`
                      : ""}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {batches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.productName} — {b.batchNumber} (Avail: {b.quantityOnHand})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Return Quantity (Base)</Label>
              <Input
                type="number"
                min={1}
                max={selectedBatch?.quantityOnHand ?? 1}
                value={qty}
                onChange={(e) => setQty(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>

            <Button type="submit" disabled={busy} className="w-full">
              {busy ? "Submitting..." : "Submit Return"}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
