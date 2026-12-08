"use client";

import { useMemo, useState, useTransition } from "react";
import { LeaveStatus } from "@prisma/client";
import { formatEnumValue } from "@/lib/format-enum";
import { toast } from "sonner";
import { AlertTriangle, Calendar, CalendarRange, Check, Plus, Tags, X } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  applyLeaveAction,
  createLeaveTypeAction,
  deactivateLeaveTypeAction,
  reviewLeaveAction,
  updateLeaveTypeAction,
} from "@/features/staff/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DatePicker } from "@/components/shared/DatePicker";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { formatDateOnly } from "@/lib/calendar/date-utils";
import { useCalendarPreference } from "@/components/shared/useCalendarPreference";
import { getLocalizedLeaveTypeName } from "@/lib/staff/leave-utils";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { TableFilterToolbar } from "@/components/shared/TableFilterToolbar";
import { TableSelectFilter } from "@/components/shared/TableSelectFilter";
import { DateFilterDropdown } from "@/components/shared/DateFilterDropdown";
import { TablePagination } from "@/components/shared/TablePagination";
import { cn } from "@/lib/utils";

const FAINT_LEAVE_COLORS = [
  "#93c5fd", // faint blue
  "#86efac", // faint emerald
  "#c4b5fd", // faint violet
  "#fde047", // faint amber
  "#fca5a5", // faint rose
  "#a5f3fc", // faint teal
  "#fed7aa", // faint orange
  "#cbd5e1", // faint slate
  "#bbf7d0", // faint green
  "#ddd6fe", // faint purple
  "#fbcfe8", // faint pink
];

function getRandomFaintColor(): string {
  return FAINT_LEAVE_COLORS[Math.floor(Math.random() * FAINT_LEAVE_COLORS.length)];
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

type StaffOption = {
  id: string;
  firstName: string;
  lastName: string;
  employeeNumber: string;
  jobTitle?: string;
  isActive: boolean;
  photoUrl?: string | null;
};
type LeaveTypeOption = {
  id: string;
  name: string;
  shortCode: string;
  color: string;
  isPaid: boolean;
  annualEntitlementDays: string | null;
  requiresApproval: boolean;
  isActive: boolean;
  _count?: { applications: number };
};
type LeaveApplicationRow = {
  id: string;
  employeeId: string;
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  requestedDays: string;
  startHalfDay: boolean;
  endHalfDay: boolean;
  reason: string | null;
  status: LeaveStatus;
  employee: { id: string; firstName: string; lastName: string; employeeNumber: string; warehouseId: string | null };
  leaveType: LeaveTypeOption;
  appliedBy: { id: string; name: string };
};
type Balance = {
  employeeId: string;
  leaveTypeId: string;
  entitlement: string | null;
  used: string;
  remaining: string | null;
};

export function LeavePageClient({
  employees,
  leaveTypes,
  calendar: calendarPreference,
  applications,
  balances,
  summary,
  canManageTypes,
  managedTypes,
}: {
  employees: StaffOption[];
  leaveTypes: LeaveTypeOption[];
  calendar: "ETHIOPIAN" | "GREGORIAN";
  applications: LeaveApplicationRow[];
  balances: Balance[];
  summary: { pending: number; onLeaveToday: number; approvedThisMonth: number };
  canManageTypes: boolean;
  managedTypes: LeaveTypeOption[];
}) {
const t = (key: string) => key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());
  const calendar = useCalendarPreference(calendarPreference);
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  // Apply dialog state
  const [isApplyOpen, setIsApplyOpen] = useState(false);
  const [employeeId, setEmployeeId] = useState(employees.find((employee) => employee.isActive)?.id ?? "");
  const [leaveTypeId, setLeaveTypeId] = useState(
    leaveTypes.find((type) => type.isActive)?.id ?? ""
  );
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [startHalfDay, setStartHalfDay] = useState(false);
  const [endHalfDay, setEndHalfDay] = useState(false);

  // Leave Type dialog state
  const [isTypeDialogOpen, setIsTypeDialogOpen] = useState(false);
  const [leaveTypeToDeactivate, setLeaveTypeToDeactivate] = useState<LeaveTypeOption | null>(null);
  const [typeId, setTypeId] = useState("");
  const [typeName, setTypeName] = useState("");
  const [shortCode, setShortCode] = useState("");
  const [color, setColor] = useState("#2563eb");
  const [isPaid, setIsPaid] = useState(true);
  const [entitlement, setEntitlement] = useState("");
  const [requiresApproval, setRequiresApproval] = useState(true);
  const [isActive, setIsActive] = useState(true);

  // History filters & pagination
  const [search, setSearch] = useState("");
  const [staffFilter, setStaffFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const employeeById = useMemo(
    () => new Map(employees.map((employee) => [employee.id, employee])),
    [employees]
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return applications.filter((item) => {
      const fullName = `${item.employee.firstName} ${item.employee.lastName}`.toLowerCase();
      const leaveTypeName = getLocalizedLeaveTypeName(item.leaveType, t).toLowerCase();
      const matchesSearch =
        !query ||
        fullName.includes(query) ||
        item.employee.employeeNumber.toLowerCase().includes(query) ||
        leaveTypeName.includes(query) ||
        (item.reason?.toLowerCase().includes(query) ?? false);

      const start = item.startDate.slice(0, 10);
      const end = item.endDate.slice(0, 10);
      const matchesDate = dateFilter
        ? start <= dateFilter && end >= dateFilter
        : (!dateFrom || end >= dateFrom) && (!dateTo || start <= dateTo);

      return (
        matchesSearch &&
        (staffFilter === "ALL" || item.employeeId === staffFilter) &&
        (statusFilter === "ALL" || item.status === statusFilter) &&
        (typeFilter === "ALL" || item.leaveTypeId === typeFilter) &&
        matchesDate
      );
    });
  }, [applications, dateFilter, dateFrom, dateTo, search, staffFilter, statusFilter, t, typeFilter]);

  const isHistoryFiltered = Boolean(
    search ||
      staffFilter !== "ALL" ||
      statusFilter !== "ALL" ||
      typeFilter !== "ALL" ||
      dateFilter ||
      dateFrom ||
      dateTo
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedApplications = useMemo(
    () => filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [currentPage, filtered, pageSize]
  );

  function resetHistoryFilters() {
    setSearch("");
    setStaffFilter("ALL");
    setStatusFilter("ALL");
    setTypeFilter("ALL");
    setDateFilter("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }

  const selectedEmployee = employees.find((e) => e.id === employeeId);
  const selectedLeaveType = leaveTypes.find((lt) => lt.id === leaveTypeId);

  function apply(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const result = await applyLeaveAction({
        employeeId,
        leaveTypeId,
        startDate,
        endDate,
        startHalfDay,
        endHalfDay,
        reason,
      });
      if (!result?.data?.success) {
        toast.error(result?.serverError || "Leave Save Failed");
        return;
      }
      toast.success("Leave Applied");
      setIsApplyOpen(false);
      router.refresh();
    });
  }

  function review(id: string, decision: "APPROVED" | "REJECTED") {
    startTransition(async () => {
      const result = await reviewLeaveAction({ id, decision });
      if (!result?.data?.success) {
        toast.error(result?.serverError || "Leave Review Failed");
        return;
      }
      toast.success((decision === "APPROVED" ? "Leave request approved" : "Leave request rejected"));
      router.refresh();
    });
  }

  function openCreateType() {
    setTypeId("");
    setTypeName("");
    setShortCode("");
    setColor(getRandomFaintColor());
    setIsPaid(true);
    setEntitlement("");
    setRequiresApproval(true);
    setIsActive(true);
    setIsTypeDialogOpen(true);
  }

  function editType(type: LeaveTypeOption) {
    setTypeId(type.id);
    setTypeName(type.name);
    setShortCode(type.shortCode);
    setColor(type.color || "#2563eb");
    setIsPaid(type.isPaid);
    setEntitlement(type.annualEntitlementDays ?? "");
    setRequiresApproval(type.requiresApproval);
    setIsActive(type.isActive);
    setIsTypeDialogOpen(true);
  }

  function saveType(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const input = {
        name: typeName,
        shortCode,
        color: color || "#2563eb",
        isPaid,
        annualEntitlementDays: entitlement ? Number(entitlement) : null,
        requiresApproval,
        isActive,
      };
      const result = typeId
        ? await updateLeaveTypeAction({ id: typeId, ...input })
        : await createLeaveTypeAction(input);
      if (!result?.data) {
        toast.error(result?.serverError || "Leave Type Save Failed");
        return;
      }
      toast.success("Leave Type Saved");
      setIsTypeDialogOpen(false);
      router.refresh();
    });
  }

  function setTypeActive(type: LeaveTypeOption, active: boolean) {
    startTransition(async () => {
      const result = active
        ? await updateLeaveTypeAction({
            id: type.id,
            name: type.name,
            shortCode: type.shortCode,
            color: type.color || "#2563eb",
            isPaid: type.isPaid,
            annualEntitlementDays: type.annualEntitlementDays
              ? Number(type.annualEntitlementDays)
              : null,
            requiresApproval: type.requiresApproval,
            isActive: true,
          })
        : await deactivateLeaveTypeAction({ id: type.id });
      if (!result?.data) {
        toast.error(result?.serverError || "Leave Type Save Failed");
        return;
      }
      toast.success((active ? "Leave type activated" : "Leave type deactivated"));
      router.refresh();
    });
  }

  function remainingFor(application: LeaveApplicationRow) {
    return balances.find(
      (balance) =>
        balance.employeeId === application.employeeId &&
        balance.leaveTypeId === application.leaveTypeId
    )?.remaining;
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <SummaryCard label={"Pending Requests"} value={summary.pending} />
        <SummaryCard label={"On Leave Today"} value={summary.onLeaveToday} />
        <SummaryCard label={"Approved This Month"} value={summary.approvedThisMonth} />
      </div>
      <Tabs defaultValue="staffLeave" className="space-y-5">
        <div className="overflow-x-auto overflow-y-hidden">
          <TabsList>
            <TabsTrigger
              value="staffLeave"
              className="flex shrink-0 items-center gap-2"
            >
              <CalendarRange className="size-4" />
              <span>{"Staff Leave Tab"}</span>
            </TabsTrigger>
            {canManageTypes && (
              <TabsTrigger
                value="leaveTypes"
                className="flex shrink-0 items-center gap-2"
              >
                <Tags className="size-4" />
                <span>{"Leave Types Tab"}</span>
              </TabsTrigger>
            )}
          </TabsList>
        </div>
        <TabsContent value="staffLeave" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">{"Leave Balances"}</h2>
              <p className="text-xs text-muted-foreground">
                {"Leave Track Subtitle"}
              </p>
            </div>
            <Button
              onClick={() => setIsApplyOpen(true)}
              className="w-full sm:w-auto flex items-center gap-1.5"
            >
              <Plus className="size-4" />
              {"Apply For Leave"}
            </Button>
          </div>

          {/* Apply for Leave Dialog */}
          <Dialog open={isApplyOpen} onOpenChange={setIsApplyOpen}>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>{"Apply For Leave"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={apply} className="space-y-4 pt-2">
                <div className="space-y-1">
                  <Label htmlFor="leave-apply-employee" required>{"Name"}</Label>
                  <Select value={employeeId} onValueChange={(val) => setEmployeeId(val ?? "")}>
                    <SelectTrigger id="leave-apply-employee" className="h-10 w-full">
                      <SelectValue placeholder="Select Employee">
                        {selectedEmployee ? `${selectedEmployee.firstName} ${selectedEmployee.lastName}` : undefined}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {employees
                        .filter((item) => item.isActive)
                        .map((item) => (
                          <SelectItem key={item.id} value={item.id}>
                            {item.firstName} {item.lastName}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="leave-apply-type" required>{"Leave Type"}</Label>
                  <Select value={leaveTypeId} onValueChange={(val) => setLeaveTypeId(val ?? "")}>
                    <SelectTrigger id="leave-apply-type" className="h-10 w-full">
                      <SelectValue placeholder={"Leave Type"}>
                        {selectedLeaveType ? (
                          <div className="flex items-center gap-2">
                            <span
                              className="size-2 rounded-full shrink-0"
                              style={{ backgroundColor: selectedLeaveType.color }}
                            />
                            <span>{getLocalizedLeaveTypeName(selectedLeaveType, t)}</span>
                          </div>
                        ) : undefined}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {leaveTypes
                        .filter((item) => item.isActive)
                        .map((item) => (
                          <SelectItem key={item.id} value={item.id}>
                            <div className="flex items-center gap-2">
                              <span
                                className="size-2 rounded-full shrink-0"
                                style={{ backgroundColor: item.color }}
                              />
                              <span>{getLocalizedLeaveTypeName(item, t)}</span>
                            </div>
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="leave-apply-start-date" required>{"Start Date"}</Label>
                    <DatePicker
                      id="leave-apply-start-date"
                      ariaLabel={"Start Date"}
                      value={startDate}
                      onChange={setStartDate}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="leave-apply-end-date" required>{"End Date"}</Label>
                    <DatePicker
                      id="leave-apply-end-date"
                      ariaLabel={"End Date"}
                      value={endDate}
                      onChange={setEndDate}
                      required
                    />
                  </div>
                </div>
                <div className="flex items-center gap-6 text-sm">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="leave-apply-start-half"
                      checked={startHalfDay}
                      onCheckedChange={(checked) => setStartHalfDay(Boolean(checked))}
                    />
                    <label
                      htmlFor="leave-apply-start-half"
                      className="text-sm font-medium leading-none cursor-pointer"
                    >
                      {"Start Half Day"}
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="leave-apply-end-half"
                      checked={endHalfDay}
                      onCheckedChange={(checked) => setEndHalfDay(Boolean(checked))}
                    />
                    <label
                      htmlFor="leave-apply-end-half"
                      className="text-sm font-medium leading-none cursor-pointer"
                    >
                      {"End Half Day"}
                    </label>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="leave-apply-reason">{"Reason"}</Label>
                  <Input
                    id="leave-apply-reason"
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    maxLength={500}
                  />
                </div>
                <DialogFooter className="pt-2">
                  <Button
                    type="submit"
                    disabled={pending || !employeeId || !leaveTypeId}
                  >
                    {pending ? "Saving" : "Apply Leave"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsApplyOpen(false)}
                  >
                    {"Cancel"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          <section className="space-y-3">
            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto rounded-xl border bg-card">
              <table className="w-full min-w-[40rem] text-left text-sm">
                <thead className="border-b bg-muted/40">
                  <tr>
                    <th className="p-3 min-w-[200px]">{"Name"}</th>
                    {leaveTypes.map((type) => (
                      <th key={type.id} className="p-3 text-center min-w-[130px]">
                        <div className="flex items-center justify-center gap-1.5">
                          <span
                            className="size-2 rounded-full shrink-0"
                            style={{ backgroundColor: type.color }}
                          />
                          <span>{getLocalizedLeaveTypeName(type, t)}</span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {employees.length === 0 ? (
                    <tr>
                      <td
                        colSpan={leaveTypes.length + 1}
                        className="p-6 text-center text-muted-foreground text-sm"
                      >
                        {"No Staff Found"}
                      </td>
                    </tr>
                  ) : (
                    employees.map((employee) => (
                      <tr
                        key={employee.id}
                        className="border-b last:border-0 hover:bg-muted/30 transition-colors"
                      >
                        <td className="p-3">
                          <div className="flex items-center gap-3">
                            <Avatar className="size-8 shrink-0">
                              <AvatarImage
                                src={employee.photoUrl ?? undefined}
                                alt={`${employee.firstName} ${employee.lastName}`}
                              />
                              <AvatarFallback className="bg-stone-100 text-xs font-semibold text-stone-700 dark:bg-zinc-800 dark:text-zinc-200">
                                {getInitials(`${employee.firstName} ${employee.lastName}`)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <div className="font-medium text-sm truncate">
                                {employee.firstName} {employee.lastName}
                              </div>
                              {employee.jobTitle ? (
                                <div className="text-xs text-muted-foreground truncate">
                                  {formatEnumValue(employee.jobTitle)}
                                </div>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        {leaveTypes.map((type) => {
                          const balance = balances.find(
                            (b) =>
                              b.employeeId === employee.id &&
                              b.leaveTypeId === type.id
                          );
                          return (
                            <td key={type.id} className="p-3 text-center">
                              <div className="text-sm font-semibold">
                                {balance?.remaining ?? "Unlimited"}{" "}
                                <span className="text-xs font-normal text-muted-foreground">
                                  / {balance?.entitlement ?? "Unlimited"}
                                </span>
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {balance?.used ?? 0} {"Used"}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View (down to 360px) */}
            <div className="md:hidden space-y-3">
              {employees.length === 0 ? (
                <div className="p-6 text-center text-muted-foreground text-sm rounded-lg border bg-card">
                  {"No Staff Found"}
                </div>
              ) : (
                employees.map((employee) => (
                  <div
                    key={employee.id}
                    className="bg-card space-y-3 rounded-lg border p-4 shadow-xs"
                  >
                    <div className="flex items-center gap-3">
                      <Avatar className="size-9 shrink-0">
                        <AvatarImage
                          src={employee.photoUrl ?? undefined}
                          alt={`${employee.firstName} ${employee.lastName}`}
                        />
                        <AvatarFallback className="bg-stone-100 text-xs font-semibold text-stone-700 dark:bg-zinc-800 dark:text-zinc-200">
                          {getInitials(`${employee.firstName} ${employee.lastName}`)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="font-semibold text-sm truncate">
                          {employee.firstName} {employee.lastName}
                        </div>
                        {employee.jobTitle && (
                          <div className="text-xs text-muted-foreground truncate">
                            {formatEnumValue(employee.jobTitle)}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 bg-muted/30 rounded p-2.5 text-xs">
                      {leaveTypes.map((type) => {
                        const balance = balances.find(
                          (b) =>
                            b.employeeId === employee.id &&
                            b.leaveTypeId === type.id
                        );
                        return (
                          <div key={type.id} className="p-1">
                            <div className="flex items-center gap-1.5 text-muted-foreground text-[10px]">
                              <span
                                className="size-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: type.color }}
                              />
                              <span className="truncate">{getLocalizedLeaveTypeName(type, t)}</span>
                            </div>
                            <div className="font-mono text-xs font-bold mt-0.5">
                              {balance?.remaining ?? "Unlimited"}{" "}
                              <span className="text-[10px] font-normal text-muted-foreground">
                                / {balance?.entitlement ?? "Unlimited"}
                              </span>
                            </div>
                            <div className="text-[10px] text-muted-foreground">
                              {balance?.used ?? 0} {"Used"}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-semibold">{"Leave History"}</h2>
            <TableFilterToolbar
              search={search}
              onSearchChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
              searchPlaceholder={"Leave Search Placeholder"}
              isFiltered={isHistoryFiltered}
              resetLabel={"Clear Filters"}
              onReset={resetHistoryFilters}
              isLoading={pending}
            >
              <TableSelectFilter
                label={"Title"}
                value={staffFilter}
                options={[
                  { value: "ALL", label: "All Staff" },
                  ...employees.map((item) => ({
                    value: item.id,
                    label: `${item.firstName} ${item.lastName}`,
                  })),
                ]}
                onValueChange={(value) => {
                  setStaffFilter(value);
                  setPage(1);
                }}
              />

              <TableSelectFilter
                label={"Leave Type"}
                value={typeFilter}
                options={[
                  { value: "ALL", label: "All Leave Types" },
                  ...leaveTypes.map((item) => ({
                    value: item.id,
                    label: getLocalizedLeaveTypeName(item, t),
                    icon: (
                      <span
                        className="size-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                    ),
                  })),
                ]}
                onValueChange={(value) => {
                  setTypeFilter(value);
                  setPage(1);
                }}
              />

              <TableSelectFilter
                label={"Status"}
                value={statusFilter}
                options={[
                  { value: "ALL", label: "All Statuses" },
                  ...["PENDING", "APPROVED", "REJECTED"].map((item) => ({
                    value: item,
                    label: t(`leaveStatus.${item}`),
                  })),
                ]}
                onValueChange={(value) => {
                  setStatusFilter(value);
                  setPage(1);
                }}
              />

              <DateFilterDropdown
                date={dateFilter}
                dateFrom={dateFrom}
                dateTo={dateTo}
                onChange={({ date, dateFrom: nextFrom, dateTo: nextTo }) => {
                  setDateFilter(date ?? "");
                  setDateFrom(nextFrom ?? "");
                  setDateTo(nextTo ?? "");
                  setPage(1);
                }}
              />
            </TableFilterToolbar>

            <div className="space-y-3">
              {paginatedApplications.map((application) => {
                const remaining = remainingFor(application);
                const balanceExceeded =
                  application.status === "PENDING" &&
                  remaining !== null &&
                  remaining !== undefined &&
                  Number(application.requestedDays) > Number(remaining);
                const employee = employeeById.get(application.employeeId);
                const fullName = `${application.employee.firstName} ${application.employee.lastName}`;
                return (
                  <article
                    key={application.id}
                    className="rounded-xl border bg-card p-4 shadow-2xs space-y-3"
                  >
                    <div className="flex items-start gap-3">
                      <Avatar className="size-10 shrink-0">
                        <AvatarImage
                          src={employee?.photoUrl ?? undefined}
                          alt={fullName}
                        />
                        <AvatarFallback className="bg-stone-100 text-xs font-semibold text-stone-700 dark:bg-zinc-800 dark:text-zinc-200">
                          {getInitials(fullName)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-sm truncate">{fullName}</p>
                            {employee?.jobTitle && (
                              <p className="text-xs text-muted-foreground truncate">
                                {formatEnumValue(employee.jobTitle)}
                              </p>
                            )}
                          </div>
                          <span
                            className={cn(
                              "rounded-full border px-2.5 py-0.5 text-xs font-semibold shrink-0",
                              application.status === "APPROVED" &&
                                "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800",
                              application.status === "PENDING" &&
                                "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800",
                              application.status === "REJECTED" &&
                                "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800"
                            )}
                          >
                            {t(`leaveStatus.${application.status}`)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                            <span
                              className="size-2 rounded-full shrink-0"
                              style={{ backgroundColor: application.leaveType.color }}
                            />
                            {getLocalizedLeaveTypeName(application.leaveType, t)}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="size-3.5 shrink-0" />
                            {formatDateOnly(application.startDate, { calendar })} –{" "}
                            {formatDateOnly(application.endDate, { calendar })} ·{" "}
                            <span className="font-medium text-foreground">
                              {application.requestedDays} {"Days"}
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {application.reason && (
                      <p className="rounded-lg bg-muted/40 px-3 py-2 text-xs text-muted-foreground leading-relaxed">
                        {application.reason}
                      </p>
                    )}

                    {balanceExceeded && (
                      <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs font-medium text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-300">
                        <AlertTriangle className="size-3.5 shrink-0" />
                        <span>{"Balance Exceeded Warning"}</span>
                      </div>
                    )}

                    {application.status === "PENDING" && (
                      <div className="flex items-center gap-2 pt-3 border-t border-border/50">
                        <Button
                          type="button"
                          size="sm"
                          className="flex-1 gap-1.5"
                          disabled={pending}
                          onClick={() => review(application.id, "APPROVED")}
                        >
                          <Check className="size-4" />
                          {"Approve"}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="flex-1 gap-1.5 text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                          disabled={pending}
                          onClick={() => review(application.id, "REJECTED")}
                        >
                          <X className="size-4" />
                          {"Reject"}
                        </Button>
                      </div>
                    )}
                  </article>
                );
              })}
              {filtered.length === 0 && (
                <p className="rounded-xl border bg-card p-6 text-center text-muted-foreground">
                  {"No Leave Requests"}
                </p>
              )}
            </div>

            <TablePagination
              page={currentPage}
              pageSize={pageSize}
              totalCount={filtered.length}
              isLoading={pending}
              onPageChange={setPage}
              onPageSizeChange={(nextSize) => {
                setPageSize(nextSize);
                setPage(1);
              }}
            />
          </section>
        </TabsContent>

        {canManageTypes && (
          <TabsContent value="leaveTypes" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{"Leave Types Tab"}</h2>
                <p className="text-xs text-muted-foreground">
                  {"Leave Types Subtitle"}
                </p>
              </div>
              <Button onClick={openCreateType} className="w-full sm:w-auto flex items-center gap-1.5">
                <Plus className="size-4" />
                {"New Leave Type"}
              </Button>
            </div>

            <div className="space-y-2">
              {managedTypes.map((type) => (
                <article
                  key={type.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="flex size-8 items-center justify-center rounded-full text-xs font-bold text-white shadow-xs"
                      style={{ backgroundColor: type.color || "#0f766e" }}
                    >
                      {type.shortCode}
                    </span>
                    <div>
                      <p className="font-medium">{getLocalizedLeaveTypeName(type, t)}</p>
                      <p className="text-xs text-muted-foreground">
                        {type.isPaid ? "Paid Leave" : "Unpaid Leave"} ·{" "}
                        {type.annualEntitlementDays
                          ? `${type.annualEntitlementDays} ${"Days"}`
                          : "Unlimited"}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        type.isActive
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"
                          : "bg-stone-100 text-stone-600 dark:bg-zinc-800 dark:text-zinc-400"
                      }`}
                    >
                      {type.isActive ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={Boolean(type._count?.applications)}
                      onClick={() => editType(type)}
                    >
                      {"Edit Leave Type"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={pending}
                      onClick={() => {
                        if (type.isActive) {
                          setLeaveTypeToDeactivate(type);
                        } else {
                          setTypeActive(type, true);
                        }
                      }}
                    >
                      {type.isActive ? "Deactivate Leave Type" : "Activate Leave Type"}
                    </Button>
                  </div>
                </article>
              ))}
            </div>

            {/* Dialog for Create & Edit Leave Type */}
            <Dialog open={isTypeDialogOpen} onOpenChange={setIsTypeDialogOpen}>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>
                    {typeId ? "Edit Leave Type" : "New Leave Type"}
                  </DialogTitle>
                </DialogHeader>
                <form onSubmit={saveType} className="space-y-4 pt-2">
                  <div className="space-y-1">
                    <Label htmlFor="leave-type-name" required>{"Type Name"}</Label>
                    <Input
                      id="leave-type-name"
                      value={typeName}
                      onChange={(event) => setTypeName(event.target.value)}
                      required
                      maxLength={60}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="leave-type-shortcode" required>{"Short Code"}</Label>
                    <Input
                      id="leave-type-shortcode"
                      value={shortCode}
                      onChange={(event) => setShortCode(event.target.value)}
                      required
                      minLength={1}
                      maxLength={3}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="leave-type-entitlement">{"Annual Entitlement"}</Label>
                    <Input
                      id="leave-type-entitlement"
                      type="number"
                      min="0"
                      max="365"
                      step="0.5"
                      value={entitlement}
                      onChange={(event) => setEntitlement(event.target.value)}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="leave-type-paid">{"Paid Leave"}</Label>
                    <Switch id="leave-type-paid" checked={isPaid} onCheckedChange={setIsPaid} />
                  </div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="leave-type-approval">{"Requires Approval"}</Label>
                    <Switch
                      id="leave-type-approval"
                      checked={requiresApproval}
                      onCheckedChange={setRequiresApproval}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="leave-type-active">{"Active"}</Label>
                    <Switch id="leave-type-active" checked={isActive} onCheckedChange={setIsActive} />
                  </div>
                  <DialogFooter className="pt-2">
                    <Button type="submit" disabled={pending}>
                      {pending ? "Saving" : "Save Leave Type"}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setIsTypeDialogOpen(false)}
                    >
                      {"Cancel"}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>

            <ConfirmDialog
              open={Boolean(leaveTypeToDeactivate)}
              onOpenChange={(open) => !open && setLeaveTypeToDeactivate(null)}
              title={"Deactivate Leave Type"}
              description={`Deactivate Leave Type Description (${leaveTypeToDeactivate?.name ?? ""})`}
              confirmText={"Deactivate Leave Type"}
              cancelText={"Cancel"}
              variant="default"
              isLoading={pending}
              onConfirm={async () => {
                if (leaveTypeToDeactivate) {
                  const target = leaveTypeToDeactivate;
                  setLeaveTypeToDeactivate(null);
                  setTypeActive(target, false);
                }
              }}
            />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}
