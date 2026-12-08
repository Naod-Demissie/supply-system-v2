"use client";

import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { parseSortDirection } from "@/lib/table-sorting";

export function useUrlTableSort() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isSorting, startTransition] = useTransition();
  const sortBy = searchParams.get("sortBy") ?? "";
  const sortDirection = parseSortDirection(
    searchParams.get("sortDirection") ?? undefined
  );

  function changeSort(field: string) {
    const params = new URLSearchParams(searchParams.toString());
    const nextDirection =
      sortBy === field && sortDirection === "asc" ? "desc" : "asc";
    params.set("sortBy", field);
    params.set("sortDirection", nextDirection);
    params.set("page", "1");
    const query = params.toString();
    startTransition(() => {
      router.replace(query ? `${pathname}?${query}` : pathname);
    });
  }

  return { sortBy, sortDirection, changeSort, isSorting };
}
