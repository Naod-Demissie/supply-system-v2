"use client";

import React, { useEffect, useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { buttonVariants } from "@/components/ui/button";
import { Menu } from "lucide-react";
import {
  WarehouseSwitcher,
  WarehouseOption,
} from "@/components/shared/WarehouseSwitcher";
import { CalendarToggle } from "@/components/shared/CalendarToggle";
import { UserMenu } from "@/components/shared/UserMenu";
import { NotificationBell } from "./NotificationBell";
import { InAppAlertItem } from "@/features/notifications/queries";
import { AppSidebar } from "./AppSidebar";
import { cn } from "@/lib/utils";
import { useSidebarCollapse } from "./SidebarCollapseContext";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface AppTopbarProps {
  warehouses?: WarehouseOption[];
  companyName?: string;
  logoDataUrl?: string | null;
  canSelectAllWarehouses?: boolean;
  selectedWarehouseId?: string | null;
  calendarPref?: "ETHIOPIAN" | "GREGORIAN";
  alerts?: InAppAlertItem[];
  alertsCount?: number;
  user?: {
    name?: string | null;
    email?: string | null;
    role?: string | null;
    photoUrl?: string | null;
  };
}

export function AppTopbar({
  warehouses = [],
  companyName,
  logoDataUrl,
  canSelectAllWarehouses = true,
  selectedWarehouseId,
  calendarPref,
  alerts = [],
  alertsCount = 0,
  user,
}: AppTopbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isCollapsed, toggleCollapse } = useSidebarCollapse();

  const [customPharmacyName, setCustomPharmacyName] = useState<string | null>(null);
  const [customLogoDataUrl, setCustomLogoDataUrl] = useState<string | null | undefined>(undefined);
  const [customUser, setCustomUser] = useState<typeof user | null>(null);

  const currentPharmacyName = customPharmacyName ?? companyName;
  const currentLogoDataUrl = customLogoDataUrl !== undefined ? customLogoDataUrl : logoDataUrl;
  const currentUser = customUser ?? user;

  useEffect(() => {
    const handleBranding = (e: Event) => {
      const customEvent = e as CustomEvent<{
        companyName?: string;
        logoDataUrl?: string | null;
      }>;
      if (customEvent.detail?.companyName !== undefined) {
        setCustomPharmacyName(customEvent.detail.companyName);
      }
      if (customEvent.detail?.logoDataUrl !== undefined) {
        setCustomLogoDataUrl(customEvent.detail.logoDataUrl);
      }
    };
    const handleProfile = (e: Event) => {
      const customEvent = e as CustomEvent<{
        name?: string;
        photoUrl?: string | null;
      }>;
      setCustomUser((prev) => {
        const base = prev ?? user;
        return {
          ...base,
          ...(customEvent.detail?.name !== undefined && {
            name: customEvent.detail.name,
          }),
          ...(customEvent.detail?.photoUrl !== undefined && {
            photoUrl: customEvent.detail.photoUrl,
          }),
        };
      });
    };
    window.addEventListener("app:branding-updated", handleBranding);
    window.addEventListener("app:profile-updated", handleProfile);
    return () => {
      window.removeEventListener("app:branding-updated", handleBranding);
      window.removeEventListener("app:profile-updated", handleProfile);
    };
  }, [user]);

  return (
    <header className="border-border bg-background/95 sticky top-0 z-40 flex h-14 w-full items-center justify-between border-b px-2 backdrop-blur-sm sm:px-4 lg:px-6">
      {/* Left: Mobile hamburger & Warehouse Switcher */}
      <div className="flex min-w-0 items-center gap-1 sm:gap-4">
        {/* Mobile menu trigger */}
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger
            className={cn(
              buttonVariants({ variant: "ghost", size: "icon" }),
              "h-10 w-10 sm:h-9 sm:w-9 min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] cursor-pointer md:hidden"
            )}
            aria-label={"Toggle navigation menu"}
          >
            <Menu className="h-5 w-5" />
          </SheetTrigger>
          <SheetContent
            side="left"
            showCloseButton={false}
            className="w-64 max-w-[calc(100vw-3rem)] gap-0 p-0"
          >
            <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
            <SheetDescription className="sr-only">Main application navigation links and settings</SheetDescription>
            <AppSidebar
              userRole={currentUser?.role}
              userName={currentUser?.name}
              userEmail={currentUser?.email}
              userPhotoUrl={currentUser?.photoUrl}
              companyName={currentPharmacyName}
              logoDataUrl={currentLogoDataUrl}
              onItemClick={() => setMobileOpen(false)}
            />
          </SheetContent>
        </Sheet>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="hidden h-9 w-9 md:inline-flex"
          aria-label={(isCollapsed ? "Expand sidebar" : "Collapse sidebar")}
          title={(isCollapsed ? "Expand sidebar" : "Collapse sidebar")}
          onClick={toggleCollapse}
        >
          {isCollapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </Button>

        {/* Warehouse Switcher */}
        <WarehouseSwitcher
          warehouses={warehouses}
          canSelectAllWarehouses={canSelectAllWarehouses}
          selectedWarehouseId={selectedWarehouseId}
        />
      </div>

      {/* Right: Calendar Toggle, Locale Switcher, Notification Bell, User Menu */}
      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
        <div className="hidden min-[360px]:block">
          <CalendarToggle initialPref={calendarPref} />
        </div>
        <NotificationBell alerts={alerts} totalCount={alertsCount} />
        <div className="bg-border mx-0.5 h-4 w-[1px] sm:mx-1 md:hidden" />
        <div className="md:hidden">
          <UserMenu user={currentUser} />
        </div>
      </div>
    </header>
  );
}
