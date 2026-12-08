"use client";

import React, { createContext, useContext } from "react";
import { Role } from "@prisma/client";

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

const CurrentUserContext = createContext<CurrentUser | null>(null);
const WarehouseModeContext = createContext<boolean>(false);

export function CurrentUserProvider({
  user,
  hasMultipleWarehouses = false,
  children,
}: {
  user: CurrentUser;
  hasMultipleWarehouses?: boolean;
  children: React.ReactNode;
}) {
  return (
    <CurrentUserContext.Provider value={user}>
      <WarehouseModeContext.Provider value={hasMultipleWarehouses}>
        {children}
      </WarehouseModeContext.Provider>
    </CurrentUserContext.Provider>
  );
}

export function useCurrentUser(): CurrentUser | null {
  return useContext(CurrentUserContext);
}

export function useHasMultipleWarehouses(): boolean {
  return useContext(WarehouseModeContext);
}
