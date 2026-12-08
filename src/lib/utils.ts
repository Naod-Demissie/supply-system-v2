export { cn } from "cn";

export function formatRole(role?: string | null): string {
  if (!role) return "Staff";
  switch (role) {
    case "SYSTEM_ADMIN":
      return "System Admin";
    case "ADMIN":
      return "Admin";
    case "STORE_KEEPER":
      return "Store Keeper";
    case "SALES":
      return "Sales Rep";
    default:
      return role.charAt(0).toUpperCase() + role.slice(1).toLowerCase().replace(/_/g, " ");
  }
}

