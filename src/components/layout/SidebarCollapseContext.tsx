"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

interface SidebarCollapseContextValue {
  isCollapsed: boolean;
  toggleCollapse: () => void;
}

const SidebarCollapseContext =
  createContext<SidebarCollapseContextValue | null>(null);

export function SidebarCollapseProvider({
  initialCollapsed,
  children,
}: {
  initialCollapsed: boolean;
  children: ReactNode;
}) {
  const [isCollapsed, setIsCollapsed] = useState(initialCollapsed);

  function toggleCollapse() {
    const collapsed = !isCollapsed;
    setIsCollapsed(collapsed);
    document.cookie = `pharmacy_sidebar_collapsed=${collapsed}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <SidebarCollapseContext.Provider value={{ isCollapsed, toggleCollapse }}>
      {children}
    </SidebarCollapseContext.Provider>
  );
}

export function useSidebarCollapse() {
  const context = useContext(SidebarCollapseContext);
  if (!context) {
    throw new Error(
      "useSidebarCollapse must be used inside SidebarCollapseProvider."
    );
  }
  return context;
}
