"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  ShoppingBag,
  Receipt,
  Boxes,
  Package,
  Truck,
  BarChart3,
  ClipboardCheck,
  Wallet,
  Users2,
  UserCheck,
  MapPin,
  Settings,
} from "lucide-react";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
} from "@/components/ui/tooltip";
import { Can } from "@/components/shared/Can";
import { Permission } from "@/lib/rbac/permissions";
import { Role } from "@prisma/client";
import { UserMenu } from "@/components/shared/UserMenu";
import { useSidebarCollapse } from "./SidebarCollapseContext";
import { BRAND, getCompanyNameLines } from "@/config/brand";

interface NavItem {
  key: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: Permission;
  role?: Role;
}

const NAV_ITEMS: NavItem[] = [
  {
    key: "dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    permission: "dashboard:view",
  },
  {
    key: "orders",
    href: "/orders",
    icon: ShoppingBag,
    permission: "order:read",
  },
  { key: "sales", href: "/sales", icon: Receipt, permission: "sale:readOwn" },
  {
    key: "cashReconciliation",
    href: "/sales/reconciliation",
    icon: ClipboardCheck,
    permission: "reconciliation:verify",
  },
  {
    key: "vanStock",
    href: "/inventory/van-stock",
    icon: Boxes,
    permission: "field:access",
    role: Role.SALES,
  },
  {
    key: "inventory",
    href: "/inventory",
    icon: Boxes,
    permission: "stock:read",
  },
  {
    key: "products",
    href: "/products",
    icon: Package,
    permission: "product:read",
  },
  {
    key: "purchasing",
    href: "/purchasing",
    icon: Truck,
    permission: "purchase:read",
  },
  {
    key: "customers",
    href: "/customers",
    icon: UserCheck,
    permission: "customer:read",
  },
  {
    key: "expenses",
    href: "/expenses",
    icon: Wallet,
    permission: "expense:read",
  },
  { key: "staff", href: "/staff", icon: Users2, permission: "employee:read" },
  {
    key: "reports",
    href: "/reports",
    icon: BarChart3,
    permission: "report:view",
  },
  {
    key: "tracking",
    href: "/tracking",
    icon: MapPin,
    permission: "tracking:view",
  },
  {
    key: "settings",
    href: "/settings",
    icon: Settings,
    permission: "settings:read",
  },
];

export interface AppSidebarProps {
  onItemClick?: () => void;
  className?: string;
  userRole?: string | null;
  userName?: string | null;
  userEmail?: string | null;
  userPhotoUrl?: string | null;
  companyName?: string;
  logoDataUrl?: string | null;
}

export function AppSidebar({
  onItemClick,
  className,
  userRole,
  userName,
  userEmail,
  userPhotoUrl,
  companyName = BRAND.name,
  logoDataUrl,
}: AppSidebarProps) {
const tMessages: Record<string, string> = {"dashboard":"Dashboard","pos":"Point of Sale","sales":"Sales","inventory":"Inventory","catalog":"Products","purchasing":"Purchasing","reports":"Reports","expenses":"Expenses","staff":"Staff","creditAccounts":"Credit Accounts","warehouses":"Warehouses","users":"Users","settings":"Settings","import":"Import","collapseSidebar":"Collapse sidebar","expandSidebar":"Expand sidebar","orders":"Orders","products":"Products","customers":"Customers","tracking":"Live Tracking","salesCollections":"Collections","salesDayCloses":"Day Closes","salesRemittances":"Remittances","vanStock":"Inventory","vanSale":"Van Sale","routeCustomers":"Route Customers","collectPayment":"Collect Payment","submitRemittance":"Submit Remittance","submitDayClose":"Day Close","myLeave":"My Leave","salesProfile":"Sales Profile","salesNavigation":"Sales navigation","cashReconciliation":"Cash Reconciliation"};
const t = (key: string) => tMessages[key] ?? key;
  const pathname = usePathname();
  const { isCollapsed: sidebarIsCollapsed } = useSidebarCollapse();
  const isCollapsed = onItemClick ? false : sidebarIsCollapsed;
  const isMobile = Boolean(onItemClick);
  const isSalesFieldRoute =
    pathname === "/sales/inventory" ||
    pathname.startsWith("/sales/inventory/") ||
    pathname === "/sales/van-stock" ||
    pathname.startsWith("/sales/van-stock/") ||
    pathname === "/inventory/van-stock" ||
    pathname.startsWith("/inventory/van-stock/") ||
    pathname === "/inventory/issues" ||
    pathname.startsWith("/inventory/issues/") ||
    pathname === "/inventory/returns" ||
    pathname.startsWith("/inventory/returns/");

  const [customCompanyName, setCustomCompanyName] = useState<string | null>(
    null
  );
  const [customLogoDataUrl, setCustomLogoDataUrl] = useState<
    string | null | undefined
  >(undefined);
  const [customUserName, setCustomUserName] = useState<string | null>(null);
  const [customUserPhotoUrl, setCustomUserPhotoUrl] = useState<
    string | null | undefined
  >(undefined);

  const currentCompanyName = customCompanyName ?? companyName;
  const currentLogoDataUrl =
    customLogoDataUrl !== undefined ? customLogoDataUrl : logoDataUrl;
  const currentUserName = customUserName ?? userName;
  const currentUserPhotoUrl =
    customUserPhotoUrl !== undefined ? customUserPhotoUrl : userPhotoUrl;

  useEffect(() => {
    const handleBranding = (e: Event) => {
      const customEvent = e as CustomEvent<{
        companyName?: string;
        logoDataUrl?: string | null;
      }>;
      if (customEvent.detail?.companyName !== undefined) {
        setCustomCompanyName(customEvent.detail.companyName);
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
      if (customEvent.detail?.name !== undefined) {
        setCustomUserName(customEvent.detail.name);
      }
      if (customEvent.detail?.photoUrl !== undefined) {
        setCustomUserPhotoUrl(customEvent.detail.photoUrl);
      }
    };
    window.addEventListener("app:branding-updated", handleBranding);
    window.addEventListener("app:profile-updated", handleProfile);
    return () => {
      window.removeEventListener("app:branding-updated", handleBranding);
      window.removeEventListener("app:profile-updated", handleProfile);
    };
  }, []);

  return (
    <aside
      className={cn(
        "bg-card text-card-foreground flex h-full flex-col transition-[width] duration-200",
        isMobile
          ? "w-full rounded-none border-none shadow-none"
          : cn(
              "border-border rounded-xl border shadow-sm",
              isCollapsed ? "w-16" : "w-64"
            ),
        className
      )}
    >
      {/* Brand / Logo */}
      <div
        className={cn(
          "relative flex h-14 shrink-0 items-center",
          isCollapsed ? "justify-center px-0" : "gap-2.5 px-4"
        )}
      >
        {currentLogoDataUrl ? (
          <Image
            src={currentLogoDataUrl}
            alt=""
            width={32}
            height={32}
            unoptimized
            className="h-8 w-8 shrink-0 object-contain"
          />
        ) : (
          <div className="bg-primary text-primary-foreground flex h-8 w-8 shrink-0 items-center justify-center rounded-lg shadow-sm">
            <Package className="text-primary-foreground h-4 w-4" />
          </div>
        )}
        {!isCollapsed && (() => {
          const [line1, line2] = getCompanyNameLines(currentCompanyName);
          return (
            <div className="text-foreground flex max-w-[12rem] min-w-0 flex-col leading-tight">
              <span className="truncate text-[13px] font-bold tracking-tight">
                {line1}
              </span>
              {line2 && (
                <span className="truncate text-xs font-bold tracking-tight">
                  {line2}
                </span>
              )}
            </div>
          );
        })()}
      </div>

      {/* Nav List */}
      <TooltipProvider delay={100}>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3 text-sm font-medium">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              ((pathname === item.href ||
                (item.href !== "/dashboard" &&
                  pathname.startsWith(item.href))) &&
                !(item.href === "/sales" && isSalesFieldRoute)) ||
              (item.key === "vanStock" && isSalesFieldRoute);

            const linkElement = (
              <Link
                key={item.key}
                href={item.href}
                prefetch={false}
                onClick={onItemClick}
                className={cn(
                  "group flex h-9 items-center rounded-md py-2 text-sm font-medium transition-colors",
                  isCollapsed ? "justify-center px-0" : "gap-3 px-3",
                  isActive
                    ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0 transition-colors",
                    isActive
                      ? "text-primary-foreground"
                      : "text-muted-foreground group-hover:text-foreground"
                  )}
                />
                {!isCollapsed && (
                  <span className="truncate">{t(item.key)}</span>
                )}
              </Link>
            );

            const wrappedLink = isCollapsed ? (
              <Tooltip key={item.key}>
                <TooltipTrigger render={linkElement} />
                <TooltipContent side="right" sideOffset={10}>
                  {t(item.key)}
                </TooltipContent>
              </Tooltip>
            ) : (
              linkElement
            );

            if (item.role && userRole !== item.role) {
              return null;
            }

            if (item.permission) {
              return (
                <Can
                  key={item.key}
                  permission={item.permission}
                  role={(userRole as Role) || undefined}
                >
                  {wrappedLink}
                </Can>
              );
            }

            return wrappedLink;
          })}
        </nav>
      </TooltipProvider>

      <footer className="shrink-0 p-3">
        <UserMenu
          user={{
            name: currentUserName,
            email: userEmail,
            role: userRole,
            photoUrl: currentUserPhotoUrl,
          }}
          variant="sidebar"
          collapsed={isCollapsed}
          isMobile={Boolean(onItemClick)}
        />
      </footer>
    </aside>
  );
}
