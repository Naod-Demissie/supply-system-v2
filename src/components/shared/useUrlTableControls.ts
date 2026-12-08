"use client";

import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export function useUrlTableControls(filterKeys: string[]) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const navigate = (params: URLSearchParams) => {
    const query = params.toString();
    startTransition(() => {
      router.replace(query ? `${pathname}?${query}` : pathname);
    });
  };

  const updateFilters = (updates: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
    });
    params.set("page", "1");
    navigate(params);
  };

  const resetFilters = () => {
    const params = new URLSearchParams(searchParams.toString());
    [...filterKeys, "page"].forEach((key) => params.delete(key));
    navigate(params);
  };

  const changePage = (page: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(page));
    navigate(params);
  };

  const changePageSize = (pageSize: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("pageSize", String(pageSize));
    params.set("page", "1");
    navigate(params);
  };

  return {
    search: searchParams.get("search") ?? "",
    getFilterValue: (key: string, defaultValue = "ALL") =>
      searchParams.get(key) ?? defaultValue,
    searchParams,
    isPending,
    updateFilters,
    resetFilters,
    changePage,
    changePageSize,
  };
}
