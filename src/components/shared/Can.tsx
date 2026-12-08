"use client";

import React from "react";
import { Role } from "@prisma/client";
import { useSession } from "@/lib/auth/auth-client";
import { Permission, can } from "@/lib/rbac/permissions";
import { useCurrentUser } from "./CurrentUserContext";

export interface CanProps {
  permission: Permission | Permission[];
  role?: Role;
  requireAll?: boolean;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

export function Can({
  permission,
  role: explicitRole,
  requireAll = false,
  fallback = null,
  children,
}: CanProps) {
  const currentUser = useCurrentUser();
  const { data: session } = useSession();
  const role = (explicitRole || currentUser?.role || session?.user?.role) as Role | undefined;

  if (!role) {
    return <>{fallback}</>;
  }

  const permissions = Array.isArray(permission) ? permission : [permission];
  const hasAccess = requireAll
    ? permissions.every((p) => can(role, p))
    : permissions.some((p) => can(role, p));

  if (!hasAccess) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
