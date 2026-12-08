"use client";

import React, { useEffect, useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  ChevronsUpDown,
  LogOut,
  Settings,
  User as UserIcon,
} from "lucide-react";
import { formatRole } from "@/lib/utils";
import { signOut, useSession } from "@/lib/auth/auth-client";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

export interface UserMenuProps {
  user?: {
    name?: string | null;
    email?: string | null;
    role?: string | null;
    photoUrl?: string | null;
  };
  variant?: "topbar" | "sidebar";
  collapsed?: boolean;
  isMobile?: boolean;
}

export function UserMenu({
  user: initialUser,
  variant = "topbar",
  collapsed = false,
  isMobile = false,
}: UserMenuProps = {}) {
  const { data: session } = useSession();
  const router = useRouter();

  const [customName, setCustomName] = useState<string | null>(null);
  const [customPhotoUrl, setCustomPhotoUrl] = useState<string | null | undefined>(undefined);

  const userName = customName ?? (initialUser?.name || session?.user?.name || "User");
  const userEmail = initialUser?.email || session?.user?.email || "";
  const userRole = initialUser?.role || session?.user?.role || "STAFF";
  const userPhotoUrl = customPhotoUrl !== undefined ? customPhotoUrl : (initialUser?.photoUrl ?? null);

  useEffect(() => {
    const handleProfile = (e: Event) => {
      const customEvent = e as CustomEvent<{
        name?: string;
        photoUrl?: string | null;
      }>;
      if (customEvent.detail?.name !== undefined) {
        setCustomName(customEvent.detail.name);
      }
      if (customEvent.detail?.photoUrl !== undefined) {
        setCustomPhotoUrl(customEvent.detail.photoUrl);
      }
    };
    window.addEventListener("app:profile-updated", handleProfile);
    return () => {
      window.removeEventListener("app:profile-updated", handleProfile);
    };
  }, []);

  async function handleSignOut() {
    await signOut();
    router.replace("/login");
  }

  const name = userName;
  const email = userEmail;
  const role = userRole;
  const initials = name
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const canViewSettings = role === "SYSTEM_ADMIN" || role === "ADMIN";
  const isSidebar = variant === "sidebar";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "focus-visible:ring-ring cursor-pointer outline-none focus-visible:ring-2",
          isSidebar
            ? "w-full rounded-md"
            : "inline-flex size-9 items-center justify-center rounded-full transition-transform hover:opacity-90"
        )}
        aria-label={"Profile"}
        title={isSidebar && collapsed ? `${name}\n${email}` : undefined}
      >
        {isSidebar ? (
          <div
            className={cn(
              "hover:bg-muted flex w-full min-w-0 items-center gap-2 rounded-md p-2 text-left transition-colors",
              collapsed && "justify-center px-0"
            )}
          >
            <Avatar className="h-8 w-8 shrink-0">
              {userPhotoUrl && (
                <AvatarImage
                  src={userPhotoUrl}
                  alt={name}
                  className="aspect-square size-full rounded-full object-cover"
                />
              )}
              <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                {initials || <UserIcon className="h-4 w-4" />}
              </AvatarFallback>
            </Avatar>
            {!collapsed && (
              <>
                <div className="grid min-w-0 flex-1 leading-tight">
                  <span className="truncate text-sm font-semibold">{name}</span>
                  <span className="text-muted-foreground truncate text-xs">
                    {email}
                  </span>
                </div>
                <ChevronsUpDown className="text-muted-foreground ml-auto h-4 w-4 shrink-0" />
              </>
            )}
          </div>
        ) : (
          <Avatar className="size-8 ring-1 ring-border/60 hover:ring-primary/40 transition-all">
            {userPhotoUrl && (
              <AvatarImage
                src={userPhotoUrl}
                alt={name}
                className="aspect-square size-full rounded-full object-cover"
              />
            )}
            <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
              {initials || <UserIcon className="size-4" />}
            </AvatarFallback>
          </Avatar>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        side={isSidebar ? (isMobile ? "bottom" : "right") : "bottom"}
        className="w-56"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col space-y-1">
              <p className="text-sm leading-none font-semibold">{name}</p>
              <p className="text-muted-foreground text-xs leading-none">
                {email}
              </p>
              <div className="pt-1">
                <span className="bg-primary/10 text-primary inline-block rounded px-1.5 py-0.5 text-[10px] font-medium">
                  {formatRole(role)}
                </span>
              </div>
            </div>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="cursor-pointer"
          onClick={() => router.push("/profile")}
        >
          <UserIcon className="mr-2 h-4 w-4" />
          <span>{"Profile"}</span>
        </DropdownMenuItem>
        {canViewSettings && (
          <DropdownMenuItem
            className="cursor-pointer"
            onClick={() => router.push("/settings")}
          >
            <Settings className="mr-2 h-4 w-4" />
            <span>{"Settings"}</span>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          className="text-destructive focus:text-destructive cursor-pointer"
          onClick={handleSignOut}
        >
          <LogOut className="mr-2 h-4 w-4" />
          <span>{"Sign Out"}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
