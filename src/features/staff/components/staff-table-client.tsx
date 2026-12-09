"use client";

import React, { useState } from "react";
import { DataTable, Column } from "@/components/shared/DataTable";
import { Badge } from "@/components/ui/badge";
import { Role } from "@prisma/client";
import { ResendInviteButton } from "@/features/users/components/resend-invite-button";
import { formatEthiopianPhone } from "@/lib/constants/ethiopia";
import { UserPlus, Mail, Phone, Building, Pencil, UserX, UserCheck, Eye } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Can } from "@/components/shared/Can";
import { Button } from "@/components/ui/button";
import { TableFilterToolbar } from "@/components/shared/TableFilterToolbar";
import { TableSelectFilter } from "@/components/shared/TableSelectFilter";
import { TablePagination } from "@/components/shared/TablePagination";
import { useUrlTableControls } from "@/components/shared/useUrlTableControls";
import { TableRowActions } from "@/components/shared/TableRowActions";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { useUrlTableSort } from "@/components/shared/useUrlTableSort";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "sonner";
import { toggleUserActiveAction } from "@/features/users/actions";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

export interface UserItem {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  phone: string | null;
  role: Role;
  isActive: boolean;
  createdAt: Date;
  photoUrl: string | null;
  userWarehouses: Array<{
    warehouse: {
      id: string;
      name: string;
      code: string;
    };
  }>;
  employeeProfile: {
    id: string;
    warehouseId: string;
    employeeNumber: string;
    jobTitle: string;
    isActive: boolean;
  } | null;
}

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}

const ROLE_DISPLAY: Record<Role, { color: string; labelKey: string }> = {
  SYSTEM_ADMIN: {
    color:
      "bg-purple-500/15 text-purple-800 dark:bg-purple-500/25 dark:text-purple-300",
    labelKey: "SYSTEM_ADMIN",
  },
  ADMIN: {
    color:
      "bg-blue-500/15 text-blue-800 dark:bg-blue-500/25 dark:text-blue-300",
    labelKey: "ADMIN",
  },
  ACCOUNTANT: {
    color:
      "bg-amber-500/15 text-amber-800 dark:bg-amber-500/25 dark:text-amber-300",
    labelKey: "ACCOUNTANT",
  },
  STORE_KEEPER: {
    color:
      "bg-teal-500/15 text-teal-800 dark:bg-teal-500/25 dark:text-teal-300",
    labelKey: "STORE_KEEPER",
  },
  SALES: {
    color:
      "bg-emerald-500/15 text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-300",
    labelKey: "SALES",
  },
  CUSTOMER: {
    color:
      "bg-neutral-500/15 text-neutral-800 dark:bg-neutral-500/25 dark:text-neutral-300",
    labelKey: "CUSTOMER",
  },
};

function RoleBadge({ role, label }: { role: Role; label: string }) {
  const conf = ROLE_DISPLAY[role];
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold ${conf?.color || ""}`}
    >
      {label}
    </span>
  );
}

export function StaffTableClient({
  users,
  totalCount,
  page,
  pageSize,
}: {
  users: UserItem[];
  totalCount: number;
  page: number;
  pageSize: number;
}) {
const tMessages: Record<string, string> = {"searchPlaceholder":"Search staff by name, email, or phone...","clearFilters":"Clear filters","allRoles":"All roles","allStatuses":"All statuses","editUser":"Edit Staff Member","name":"Full Name","email":"Email Address","phone":"Phone Number","role":"System Role","assignedBranches":"Assigned Branches","assignVan":"Assign Van","assignVanHelper":"Select an existing van or auto-create a new van for this sales rep.","autoCreateVan":"Auto-create a new Van","noVanAssigned":"No van assigned","status":"Status","notes":"Notes","active":"Active","inactive":"Inactive","resendInvite":"Resend Invite","inviteSent":"Invitation email sent successfully.","saveUser":"Save Staff Member","createUser":"Create Staff Member","roles.SYSTEM_ADMIN":"System Admin","roles.ADMIN":"Admin","roles.STORE_KEEPER":"Store Keeper","roles.SALES":"Sales Rep","roles.ACCOUNTANT":"Accountant","roles.CUSTOMER":"Customer","successCreated":"Staff member created successfully.","successUpdated":"Staff member updated successfully.","errorSaving":"Failed to save staff member.","deactivate":"Deactivate","activate":"Activate","deactivateConfirmTitle":"Deactivate Staff Member","deactivateConfirmDescription":"Are you sure you want to deactivate {name}? They will no longer be able to log in or access the system.","userDeactivated":"Staff member deactivated successfully.","userActivated":"Staff member activated successfully.","errorDeactivating":"Failed to update staff member status.","staffProfile":"የሰራተኛ መገለጫ"};
const t = (key: string) => tMessages[key] ?? key;
  const router = useRouter();
  const [isPendingToggle, setIsPendingToggle] = useState(false);
  const [userToDeactivate, setUserToDeactivate] = useState<UserItem | null>(null);

  const handleToggleActive = async (user: UserItem, newActive: boolean) => {
    setIsPendingToggle(true);
    try {
      const result = await toggleUserActiveAction({
        userId: user.id,
        isActive: newActive,
      });

      if (!result?.data?.success) {
        toast.error(result?.serverError || "Failed to update staff member status.");
        return;
      }

      toast.success((newActive ? "Staff member activated successfully." : "Staff member deactivated successfully."));
      setUserToDeactivate(null);
      router.refresh();
    } catch {
      toast.error("Failed to update staff member status.");
    } finally {
      setIsPendingToggle(false);
    }
  };

  const {
    search,
    getFilterValue,
    isPending,
    updateFilters,
    resetFilters,
    changePage,
    changePageSize,
  } = useUrlTableControls(["search", "role", "status"]);
  const { sortBy, sortDirection, changeSort } = useUrlTableSort();
  const roleFilter = getFilterValue("role");
  const statusFilter = getFilterValue("status");

  const columns: Column<UserItem>[] = [
    {
      key: "name",
      header: "Full Name",
      sortValue: (user) => user.name,
      cell: (u) => (
        <div className="flex items-center gap-3">
          <Avatar className="size-9">
            <AvatarImage src={u.photoUrl ?? undefined} alt={u.name} />
            <AvatarFallback>{getInitials(u.name)}</AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-col">
            <Link
              href={
                u.employeeProfile
                  ? `/staff/${u.employeeProfile.id}`
                  : `/profile`
              }
              className="text-foreground font-semibold hover:text-primary"
            >
              {u.name}
            </Link>
            <span className="text-muted-foreground flex items-center gap-1 text-xs">
              <Mail className="h-3 w-3" />
              {u.email}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: "role",
      header: "System Role",
      className: "min-w-[140px] whitespace-nowrap",
      sortValue: (user) => user.role,
      cell: (u) => <RoleBadge role={u.role} label={t(`roles.${u.role}`)} />,
    },
    {
      key: "warehouses",
      header: "Assigned Branches",
      sortValue: (user) => user.userWarehouses.map((warehouse) => warehouse.warehouse.name).join(", "),
      cell: (u) => {
        if (u.role === Role.SYSTEM_ADMIN) {
          return (
            <span className="text-muted-foreground text-xs italic">
              {"All Warehouses"}
            </span>
          );
        }
        if (u.userWarehouses.length === 0) {
          return (
            <span className="text-destructive text-xs">{"None assigned"}</span>
          );
        }
        return (
          <div className="flex max-w-xs flex-wrap gap-1">
            {u.userWarehouses.map((ub) => (
              <Badge
                key={ub.warehouse.id}
                variant="outline"
                className="py-0 text-[10px]"
              >
                {ub.warehouse.name} ({ub.warehouse.code})
              </Badge>
            ))}
          </div>
        );
      },
    },
    {
      key: "phone",
      header: "Phone Number",
      sortValue: (user) => user.phone ?? "",
      cell: (u) => (
        <span className="text-muted-foreground font-mono text-xs">
          {u.phone ? formatEthiopianPhone(u.phone) : "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortValue: (user) => user.isActive ? 1 : 0,
      cell: (u) => (
        <Badge variant={u.isActive ? "outline" : "secondary"}>
          {u.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      cell: (u) => (
        <TableRowActions>
          <DropdownMenuItem
            onClick={() =>
              router.push(
                u.employeeProfile
                  ? `/staff/${u.employeeProfile.id}`
                  : `/profile`
              )
            }
          >
            <Eye className="size-4" />
            {"View"}
          </DropdownMenuItem>
          <ResendInviteButton
            userId={u.id}
            email={u.email}
            asMenuItem
          />
          <Can permission="user:update">
            <DropdownMenuItem
              onClick={() =>
                router.push(
                  u.employeeProfile
                    ? `/staff/${u.employeeProfile.id}/edit`
                    : `/staff/${u.id}/edit`
                )
              }
            >
              <Pencil className="mr-2 h-4 w-4" />
              {"Edit"}
            </DropdownMenuItem>
          </Can>
          <Can permission="user:deactivate">
            {u.isActive ? (
              <DropdownMenuItem
                onClick={() => setUserToDeactivate(u)}
                className="text-destructive focus:text-destructive"
              >
                <UserX className="size-4" />
                {"Deactivate"}
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem
                onClick={() => handleToggleActive(u, true)}
              >
                <UserCheck className="size-4" />
                {"Activate"}
              </DropdownMenuItem>
            )}
          </Can>
        </TableRowActions>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <TableFilterToolbar
        search={search}
        onSearchChange={(value) =>
          updateFilters({ search: value.trim() ? value : null })
        }
        searchPlaceholder={"Search staff by name, email, or phone..."}
        isFiltered={Boolean(
          search || roleFilter !== "ALL" || statusFilter !== "ALL"
        )}
        resetLabel={"Clear filters"}
        onReset={resetFilters}
        isLoading={isPending}
        actionComponent={
          <Can permission="user:create">
            <Link href="/staff/new" className="w-full sm:w-auto">
              <Button size="sm" className="w-full sm:w-auto">
                <UserPlus className="mr-1.5 h-4 w-4" />
                {"New staff member"}
              </Button>
            </Link>
          </Can>
        }
      >
        <TableSelectFilter
          label={"System Role"}
          value={roleFilter}
          options={[
            { value: "ALL", label: "All roles" },
            ...Object.values(Role)
              .filter((role) => role !== Role.SYSTEM_ADMIN)
              .map((role) => ({
              value: role,
              label: t(`roles.${role}`),
              })),
          ]}
          onValueChange={(value) =>
            updateFilters({ role: value === "ALL" ? null : value })
          }
        />
        <TableSelectFilter
          label={"Status"}
          value={statusFilter}
          options={[
            { value: "ALL", label: "All statuses" },
            { value: "ACTIVE", label: "Active" },
            { value: "INACTIVE", label: "Inactive" },
          ]}
          onValueChange={(value) =>
            updateFilters({ status: value === "ALL" ? null : value })
          }
        />
      </TableFilterToolbar>

      <DataTable
        columns={columns}
        data={users}
        keyExtractor={(u) => u.id}
        rowHref={(u) =>
          u.employeeProfile
            ? `/staff/${u.employeeProfile.id}`
            : `/profile`
        }
        sorting={sortBy ? { field: sortBy, direction: sortDirection } : undefined}
        onSort={changeSort}
        renderMobileCard={(u) => (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <Avatar className="size-10 shrink-0">
                  <AvatarImage src={u.photoUrl ?? undefined} alt={u.name} />
                  <AvatarFallback>{getInitials(u.name)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <h4 className="text-foreground text-base font-semibold">
                  <Link
                    href={
                      u.employeeProfile
                        ? `/staff/${u.employeeProfile.id}`
                        : `/profile`
                    }
                    className="hover:text-primary"
                  >
                    {u.name}
                  </Link>
                  </h4>
                  <p className="text-muted-foreground text-xs truncate">{u.email}</p>
                  <div className="mt-1.5 w-full">
                    <RoleBadge role={u.role} label={t(`roles.${u.role}`)} />
                  </div>
                </div>
              </div>
              <Badge variant={u.isActive ? "outline" : "secondary"} className="shrink-0">
                {u.isActive ? "Active" : "Inactive"}
              </Badge>
            </div>

            <div className="text-muted-foreground space-y-1 border-t pt-2 text-xs">
              {u.phone && (
                <div>
                  <Phone className="mr-1 inline h-3.5 w-3.5" />
                  {formatEthiopianPhone(u.phone)}
                </div>
              )}
              <div>
                <Building className="mr-1 inline h-3.5 w-3.5" />
                {u.role === Role.SYSTEM_ADMIN
                  ? "All Warehouses"
                  : u.userWarehouses.map((ub) => ub.warehouse.name).join(", ") ||
                    "None assigned"}
              </div>
            </div>

            <div className="flex items-center justify-between border-t pt-2">
              <ResendInviteButton userId={u.id} email={u.email} />
              <div className="flex gap-2">
                <Can permission="user:update">
                  <Link
                    href={
                      u.employeeProfile
                        ? `/staff/${u.employeeProfile.id}/edit`
                        : `/staff/${u.id}/edit`
                    }
                  >
                    <Button variant="outline" size="sm" className="gap-1.5">
                      <Pencil className="size-4" />
                      {"Edit"}
                    </Button>
                  </Link>
                </Can>
                <Can permission="user:deactivate">
                  {u.isActive ? (
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5 text-destructive hover:text-destructive hover:bg-destructive/10"
                      onClick={() => setUserToDeactivate(u)}
                    >
                      <UserX className="size-4" />
                      {"Deactivate"}
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5 text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 dark:text-emerald-400"
                      onClick={() => handleToggleActive(u, true)}
                    >
                      <UserCheck className="size-4" />
                      {"Activate"}
                    </Button>
                  )}
                </Can>
              </div>
            </div>
          </div>
        )}
      />
      <TablePagination
        page={page}
        pageSize={pageSize}
        totalCount={totalCount}
        isLoading={isPending}
        onPageChange={changePage}
        onPageSizeChange={changePageSize}
      />

      <ConfirmDialog
        open={Boolean(userToDeactivate)}
        onOpenChange={(open) => !open && setUserToDeactivate(null)}
        title={"Deactivate Staff Member"}
        description={
          userToDeactivate
            ? `Are you sure you want to deactivate ${userToDeactivate.name}? They will no longer be able to log in or access the system.`
            : undefined
        }
        confirmText={"Deactivate"}
        cancelText={"Cancel"}
        variant="destructive"
        isLoading={isPendingToggle}
        onConfirm={async () => {
          if (userToDeactivate) {
            await handleToggleActive(userToDeactivate, false);
          }
        }}
      />
    </div>
  );
}
