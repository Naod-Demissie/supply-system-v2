"use client";

import React, { useState, useRef, useSyncExternalStore, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  AlertTriangle,
  Clock,
  FileText,
  CheckCircle2,
  ArrowRight,
  Trash2,
} from "lucide-react";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
} from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { InAppAlertItem } from "@/features/notifications/queries";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const STORAGE_KEY = "pharmacy_dismissed_alerts";

function subscribeDismissed(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener("pharmacy-dismissed-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("pharmacy-dismissed-change", callback);
  };
}

function getDismissedSnapshot(): string {
  if (typeof window === "undefined") return "[]";
  return localStorage.getItem(STORAGE_KEY) || "[]";
}

function getServerSnapshot(): string {
  return "[]";
}

function setDismissedInStorage(nextIds: Set<string>) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(nextIds)));
    window.dispatchEvent(new Event("pharmacy-dismissed-change"));
  } catch {
    // ignore
  }
}

interface SwipeableAlertItemProps {
  alert: InAppAlertItem;
  onDelete: (id: string) => void;
  onSelect: (href: string) => void;
}

function SwipeableAlertItem({ alert, onDelete, onSelect }: SwipeableAlertItemProps) {
  const [offsetX, setOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  const startRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const isSwipingRef = useRef(false);

  const THRESHOLD = 70; // px swipe to trigger delete

  const triggerDelete = (direction: "left" | "right") => {
    setIsDeleting(true);
    setOffsetX(direction === "left" ? -400 : 400);

    setTimeout(() => {
      setIsCollapsed(true);
      setTimeout(() => {
        onDelete(alert.id);
      }, 180);
    }, 150);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    startRef.current = {
      x: e.clientX,
      y: e.clientY,
      time: Date.now(),
    };
    isSwipingRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!startRef.current) return;
    const diffX = e.clientX - startRef.current.x;
    const diffY = e.clientY - startRef.current.y;

    if (!isSwipingRef.current) {
      // If user moved vertically more than horizontally, let it scroll naturally
      if (Math.abs(diffY) > 7 && Math.abs(diffY) > Math.abs(diffX)) {
        startRef.current = null;
        return;
      }
      // If user moved horizontally enough, start swiping
      if (Math.abs(diffX) > 7) {
        isSwipingRef.current = true;
        setIsDragging(true);
        try {
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        } catch {}
      }
    }

    if (isSwipingRef.current) {
      const sign = diffX < 0 ? -1 : 1;
      const absDiff = Math.abs(diffX);
      const dampened = absDiff > 120 ? 120 + (absDiff - 120) * 0.35 : absDiff;
      setOffsetX(sign * dampened);
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!startRef.current) return;

    if (isSwipingRef.current) {
      try {
        if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) {
          (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
        }
      } catch {}

      const diffX = e.clientX - startRef.current.x;
      if (Math.abs(diffX) >= THRESHOLD) {
        triggerDelete(diffX < 0 ? "left" : "right");
      } else {
        // Snap back smoothly
        setOffsetX(0);
      }
    } else {
      // Normal click without swipe
      const diffX = Math.abs(e.clientX - startRef.current.x);
      const diffY = Math.abs(e.clientY - startRef.current.y);
      if (diffX < 5 && diffY < 5) {
        onSelect(alert.href);
      }
    }

    startRef.current = null;
    isSwipingRef.current = false;
    setIsDragging(false);
  };

  const Icon =
    alert.type === "EXPIRY"
      ? Clock
      : alert.type === "LOW_STOCK"
      ? AlertTriangle
      : FileText;

  const isPastThreshold = Math.abs(offsetX) >= THRESHOLD;
  const isLeftSwipe = offsetX < 0;
  const isRightSwipe = offsetX > 0;

  return (
    <div
      style={{
        maxHeight: isCollapsed ? 0 : "140px",
        opacity: isCollapsed ? 0 : 1,
        transition: isCollapsed ? "max-height 0.2s ease, opacity 0.2s ease" : undefined,
      }}
      className={cn(
        "relative overflow-hidden group select-none touch-pan-y",
        isCollapsed && "pointer-events-none"
      )}
    >
      {/* Background Revealed Delete Layer */}
      <div
        className={cn(
          "absolute inset-0 flex items-center bg-rose-600 text-white font-medium text-xs px-4 transition-colors",
          isLeftSwipe ? "justify-end" : "justify-start"
        )}
        style={{
          opacity: Math.min(Math.abs(offsetX) / (THRESHOLD * 0.7), 1),
        }}
      >
        <div
          className={cn(
            "flex items-center gap-1.5 transition-transform duration-150",
            isPastThreshold ? "scale-105 font-bold" : "scale-95 opacity-80"
          )}
        >
          {isRightSwipe && <Trash2 className="h-4 w-4" />}
          <span>{isPastThreshold ? "Release to delete" : "Delete"}</span>
          {isLeftSwipe && <Trash2 className="h-4 w-4" />}
        </div>
      </div>

      {/* Foreground Content Card */}
      <div
        role="button"
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelect(alert.href);
          }
        }}
        style={{
          transform: `translateX(${offsetX}px)`,
          transition: isDragging
            ? "none"
            : "transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.18s ease",
          opacity: isDeleting ? 0 : 1,
        }}
        className={cn(
          "relative bg-card block p-3 text-left cursor-pointer transition-colors border-b border-border/40",
          !isDragging && "hover:bg-muted/50 active:bg-muted/70"
        )}
      >
        <div className="flex items-start gap-2.5">
          <div
            className={cn(
              "p-1.5 rounded-md mt-0.5 shrink-0",
              alert.severity === "destructive"
                ? "bg-destructive/10 text-destructive"
                : "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400"
            )}
          >
            <Icon className="h-3.5 w-3.5" />
          </div>
          <div className="flex-1 min-w-0 pr-2">
            <p className="text-xs font-semibold text-foreground break-words text-wrap">
              {alert.title}
            </p>
            <p className="text-[11px] text-muted-foreground mt-0.5 break-words text-wrap">
              {alert.description}
            </p>
          </div>
          {/* Quick Click Delete Icon for Desktop */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerDelete("left");
            }}
            className="opacity-0 group-hover:opacity-100 transition-opacity p-1 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded shrink-0 self-center"
            title={"Delete notification"}
            aria-label={"Delete notification"}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

interface NotificationBellProps {
  alerts: InAppAlertItem[];
  totalCount?: number;
}

export function NotificationBell({ alerts }: NotificationBellProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"ALL" | "EXPIRY" | "LOW_STOCK">("ALL");

  const dismissedJson = useSyncExternalStore(
    subscribeDismissed,
    getDismissedSnapshot,
    getServerSnapshot
  );

  const dismissedIds = useMemo(() => {
    try {
      const parsed = JSON.parse(dismissedJson);
      return new Set<string>(Array.isArray(parsed) ? parsed : []);
    } catch {
      return new Set<string>();
    }
  }, [dismissedJson]);

  const activeAlerts = useMemo(
    () => alerts.filter((a) => !dismissedIds.has(a.id)),
    [alerts, dismissedIds]
  );

  const activeCount = activeAlerts.length;

  const expiryCount = useMemo(
    () => activeAlerts.filter((a) => a.type === "EXPIRY").length,
    [activeAlerts]
  );

  const lowStockCount = useMemo(
    () => activeAlerts.filter((a) => a.type === "LOW_STOCK").length,
    [activeAlerts]
  );

  const filteredAlerts = useMemo(() => {
    if (filter === "ALL") return activeAlerts;
    return activeAlerts.filter((a) => a.type === filter);
  }, [activeAlerts, filter]);

  const handleDeleteAlert = (id: string) => {
    const next = new Set(dismissedIds);
    next.add(id);
    setDismissedInStorage(next);

    toast.info("Notification removed", {
      action: {
        label: "Undo",
        onClick: () => {
          const restored = new Set(dismissedIds);
          restored.delete(id);
          setDismissedInStorage(restored);
        },
      },
    });
  };

  const handleClearAll = () => {
    const next = new Set(dismissedIds);
    activeAlerts.forEach((a) => next.add(a.id));
    setDismissedInStorage(next);
    toast.info("All notifications cleared");
  };

  const handleSelectAlert = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className="relative inline-flex h-10 w-10 sm:h-9 sm:w-9 min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] items-center justify-center rounded-lg border border-transparent text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
        aria-label={"View notifications"}
      >
        <Bell className="h-4 w-4" />
        {activeCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground animate-in zoom-in-50">
            {activeCount > 9 ? "9+" : activeCount}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[calc(100vw-2rem)] sm:w-96 max-w-sm p-0 shadow-lg">
        <PopoverHeader className="flex flex-col gap-2 border-b px-4 py-3">
          <div className="flex flex-row flex-wrap items-center justify-between gap-1">
            <PopoverTitle className="text-xs font-semibold uppercase text-muted-foreground">
              {"System Alerts"}
            </PopoverTitle>
            <div className="flex items-center gap-2">
              {activeCount > 0 && (
                <>
                  <Badge variant="secondary" className="text-[10px]">
                    {activeCount} {"Active"}
                  </Badge>
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className="text-[11px] text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
                    title={"Clear all alerts"}
                  >
                    {"Clear all"}
                  </button>
                </>
              )}
            </div>
          </div>
          {activeCount > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => setFilter("ALL")}
                className={cn(
                  "flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer",
                  filter === "ALL"
                    ? "bg-primary text-primary-foreground font-semibold"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                )}
              >
                <span>{"All"}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.2 text-[10px] font-semibold",
                    filter === "ALL"
                      ? "bg-primary-foreground/20 text-primary-foreground"
                      : "bg-stone-200/70 text-stone-700 dark:bg-zinc-800 dark:text-zinc-300"
                  )}
                >
                  {activeCount}
                </span>
              </button>
              {expiryCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFilter("EXPIRY")}
                  className={cn(
                    "flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer",
                    filter === "EXPIRY"
                      ? "bg-primary text-primary-foreground font-semibold"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span>{"Expiry"}</span>
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.2 text-[10px] font-semibold",
                      filter === "EXPIRY"
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-stone-200/70 text-stone-700 dark:bg-zinc-800 dark:text-zinc-300"
                    )}
                  >
                    {expiryCount}
                  </span>
                </button>
              )}
              {lowStockCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFilter("LOW_STOCK")}
                  className={cn(
                    "flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer",
                    filter === "LOW_STOCK"
                      ? "bg-primary text-primary-foreground font-semibold"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span>{"Stock"}</span>
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.2 text-[10px] font-semibold",
                      filter === "LOW_STOCK"
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-stone-200/70 text-stone-700 dark:bg-zinc-800 dark:text-zinc-300"
                    )}
                  >
                    {lowStockCount}
                  </span>
                </button>
              )}
            </div>
          )}
        </PopoverHeader>

        {activeCount > 0 && (
          <div className="bg-muted/40 px-3 py-1 border-b text-[10px] text-muted-foreground flex items-center justify-between">
            <span>{"Swipe item left or right to delete"}</span>
          </div>
        )}

        <div className="max-h-80 overflow-y-auto divide-y divide-border/60">
          {filteredAlerts.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground flex flex-col items-center gap-2">
              <CheckCircle2 className="h-8 w-8 text-emerald-600/70" />
              <span>{"No alerts found."}</span>
            </div>
          ) : (
            filteredAlerts.map((alert) => (
              <SwipeableAlertItem
                key={alert.id}
                alert={alert}
                onDelete={handleDeleteAlert}
                onSelect={handleSelectAlert}
              />
            ))
          )}
        </div>

        <div className="border-t p-2 bg-muted/20 flex justify-between items-center text-xs">
          <Link
            href="/inventory/expiry"
            onClick={() => setOpen(false)}
            className="text-xs text-primary hover:underline flex items-center gap-1 font-medium px-2 py-1"
          >
            <span>{"Expiry Monitor"}</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
          <Link
            href="/inventory/low-stock"
            onClick={() => setOpen(false)}
            className="text-xs text-primary hover:underline flex items-center gap-1 font-medium px-2 py-1"
          >
            <span>{"Low Stock"}</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
