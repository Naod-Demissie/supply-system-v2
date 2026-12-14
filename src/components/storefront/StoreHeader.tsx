"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getCompanyNameLines } from "@/config/brand";
import { signOut, useSession } from "@/lib/auth/auth-client";
import { useCart } from "./CartProvider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  MapPin,
  Package,
  Search,
  ShoppingCart,
  User,
} from "lucide-react";

interface StoreHeaderProps {
  companyName: string;
  logoDataUrl?: string | null;
  categories: Array<{ id: string; name: string; nameAm: string | null; slug: string }>;
  user?: { name: string; role: string } | null;
}

export function StoreHeader({
  companyName,
  logoDataUrl,
  categories,
  user: initialUser,
}: StoreHeaderProps) {
  const router = useRouter();
  const { data: sessionData } = useSession();
  const user =
    initialUser ??
    (sessionData?.user
      ? {
          name: sessionData.user.name,
          role: String(
            (sessionData.user as unknown as Record<string, unknown>).role ||
              "CUSTOMER"
          ),
        }
      : null);
  const { itemCount, setIsOpen } = useCart();
  const [search, setSearch] = useState("");
  const [categorySlug, setCategorySlug] = useState("");
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      router.replace("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (search.trim()) params.set("q", search.trim());
    if (categorySlug) params.set("category", categorySlug);
    const qs = params.toString();
    router.push(qs ? `/shop?${qs}` : "/shop");
  };

  const [line1, line2] = getCompanyNameLines(companyName);

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-card/95 shadow-[0_1px_6px_rgba(0,0,0,0.04)] backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-3 gap-y-2.5 px-3 py-2.5 sm:flex-nowrap sm:gap-6 sm:px-6 sm:py-3">
        {/* Left: Brand Logo */}
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          {logoDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoDataUrl}
              alt={companyName}
              className="h-9 w-9 rounded-md object-contain"
            />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Package className="h-5 w-5" />
            </div>
          )}
          <div className="flex flex-col leading-tight">
            <span className="text-sm font-extrabold tracking-tight text-foreground sm:text-base">
              {line1}
            </span>
            {line2 && (
              <span className="text-xs font-bold tracking-tight text-foreground sm:text-sm">
                {line2}
              </span>
            )}
          </div>
        </Link>

        {/* Center: AliExpress-style Pill Search Bar (without camera capture) */}
        <form
          onSubmit={handleSearch}
          className="order-last flex w-full items-center sm:order-none sm:flex-1 sm:max-w-2xl"
        >
          <div className="flex h-11 w-full items-center rounded-full border border-foreground/20 bg-background py-[1px] pl-3 pr-[1px] transition-all focus-within:border-foreground focus-within:ring-2 focus-within:ring-foreground/10">
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Category"
                className="no-mobile-touch-target mr-2 hidden max-w-[140px] cursor-pointer items-center gap-1 truncate border-r border-border bg-transparent pr-2.5 text-xs font-medium text-muted-foreground outline-none hover:text-foreground sm:flex"
              >
                <span className="truncate">
                  {categorySlug
                    ? (() => {
                        const found = categories.find((c) => c.slug === categorySlug);
                        return found ? found.name : "All Categories";
                      })()
                    : "All Categories"}
                </span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-52 max-h-72 overflow-y-auto">
                <DropdownMenuItem
                  onClick={() => setCategorySlug("")}
                  className="cursor-pointer text-xs font-medium"
                >
                  All Categories
                </DropdownMenuItem>
                {categories.map((c) => (
                  <DropdownMenuItem
                    key={c.id}
                    onClick={() => setCategorySlug(c.slug)}
                    className="cursor-pointer text-xs"
                  >
                    {c.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products..."
              aria-label="Search products"
              className="min-w-0 flex-1 bg-transparent px-1.5 text-sm text-foreground placeholder:text-muted-foreground outline-none"
            />
            <button
              type="submit"
              aria-label="Search"
              className="no-mobile-touch-target my-[1px] flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-primary px-4 text-primary-foreground transition-colors hover:bg-primary/85"
            >
              <Search className="h-4 w-4 stroke-[2.25]" />
            </button>
          </div>
        </form>

        {/* Right: AliExpress-style Utility Menu Items */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-3">
          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Account menu"
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/60 outline-none"
              >
                <User className="h-5 w-5 shrink-0 text-foreground" />
                <div className="hidden flex-col text-left leading-tight md:flex">
                  <span className="text-[11px] text-muted-foreground">
                    Welcome
                  </span>
                  <span className="flex items-center gap-0.5 text-xs font-bold text-foreground">
                    <span className="max-w-[110px] truncate">{user.name}</span>
                    <ChevronDown className="h-3 w-3 text-muted-foreground" />
                  </span>
                </div>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                {user.role === "CUSTOMER" ? (
                  <>
                    <DropdownMenuItem
                      onClick={() => router.push("/account")}
                      className="cursor-pointer text-xs font-medium"
                    >
                      <LayoutDashboard className="mr-2 h-3.5 w-3.5" />
                      My Account
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => router.push("/account/orders")}
                      className="cursor-pointer text-xs font-medium"
                    >
                      <Package className="mr-2 h-3.5 w-3.5" />
                      My Orders
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => router.push("/account/addresses")}
                      className="cursor-pointer text-xs font-medium"
                    >
                      <MapPin className="mr-2 h-3.5 w-3.5" />
                      Addresses
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => router.push("/account/profile")}
                      className="cursor-pointer text-xs font-medium"
                    >
                      <User className="mr-2 h-3.5 w-3.5" />
                      Profile
                    </DropdownMenuItem>
                  </>
                ) : (
                  <DropdownMenuItem
                    onClick={() => router.push("/dashboard")}
                    className="cursor-pointer text-xs font-medium"
                  >
                    <LayoutDashboard className="mr-2 h-3.5 w-3.5" />
                    Dashboard
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  disabled={signingOut}
                  onClick={handleSignOut}
                  className="cursor-pointer text-xs font-medium text-destructive focus:text-destructive"
                >
                  <LogOut className="mr-2 h-3.5 w-3.5" />
                  {signingOut ? "Signing out..." : "Sign Out"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Sign in or Register"
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/60 outline-none"
              >
                <User className="h-5 w-5 shrink-0 text-foreground" />
                <div className="hidden flex-col text-left leading-tight md:flex">
                  <span className="text-[11px] text-muted-foreground">
                    Welcome
                  </span>
                  <span className="flex items-center gap-0.5 text-xs font-bold text-foreground">
                    <span>Sign in / Register</span>
                    <ChevronDown className="h-3 w-3 text-muted-foreground" />
                  </span>
                </div>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem
                  onClick={() => router.push("/login")}
                  className="cursor-pointer text-xs font-medium"
                >
                  Sign in
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => router.push("/register")}
                  className="cursor-pointer text-xs font-medium"
                >
                  Register
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          <button
            type="button"
            onClick={() => setIsOpen(true)}
            aria-label={`${itemCount} items in cart`}
            className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/60"
          >
            <div className="relative flex items-center">
              <ShoppingCart className="h-5 w-5 shrink-0 text-foreground" />
              <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground sm:hidden">
                {itemCount}
              </span>
            </div>
            <div className="hidden flex-col items-start leading-tight sm:flex">
              <span className="inline-flex h-4 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">
                {itemCount}
              </span>
              <span className="text-xs font-bold text-foreground">Cart</span>
            </div>
          </button>
        </div>
      </div>
    </header>
  );
}
