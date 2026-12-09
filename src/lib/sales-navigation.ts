const NON_SALES_ROOTS = new Set([
  "inventory",
  "leave",
  "profile",
  "requests",
  "returns",
  "van-stock",
  "visits",
]);

export function isSalesRegisterPath(pathname: string) {
  if (pathname === "/sales" || pathname === "/sales/new") return true;
  const [, root, section] = pathname.split("/");
  return root === "sales" && !NON_SALES_ROOTS.has(section ?? "");
}
