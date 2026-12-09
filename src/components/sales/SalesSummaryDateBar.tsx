"use client";

import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function SalesSummaryDateBar({ selectedDate }: { selectedDate: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const handleDateChange = (nextDate: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (nextDate) params.set("date", nextDate);
    else params.delete("date");
    startTransition(() => {
      router.replace(`${pathname}?${params.toString()}`);
    });
  };

  return (
    <div className="bg-card flex flex-wrap items-end justify-between gap-4 rounded-xl border p-4 print:hidden">
      <div className="space-y-1.5">
        <Label htmlFor="summary-date" className="text-xs">
          Summary Date
        </Label>
        <Input
          id="summary-date"
          type="date"
          value={selectedDate}
          onChange={(e) => handleDateChange(e.target.value)}
          className="h-9 w-44"
          disabled={isPending}
        />
      </div>

      <Button
        type="button"
        variant="outline"
        onClick={() => window.print()}
        className="gap-2"
      >
        <Printer className="h-4 w-4" />
        Print Daily Summary
      </Button>
    </div>
  );
}
