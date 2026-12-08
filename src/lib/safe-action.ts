import { createSafeActionClient, DEFAULT_SERVER_ERROR_MESSAGE } from "next-safe-action";
import { requireActiveUser } from "@/lib/auth/session";
import { AppError, requirePermission } from "@/lib/rbac/guards";
import { Permission } from "@/lib/rbac/permissions";
import { logger } from "@/lib/logger";

export const baseAction = createSafeActionClient({
  handleServerError: (e) => {
    logger.error({ error: e }, "Server Action Error");

    if (e instanceof AppError) {
      return e.message;
    }

    if (e instanceof Error) {
      return e.message;
    }

    return DEFAULT_SERVER_ERROR_MESSAGE;
  },
});

export const authedAction = baseAction.use(async ({ next }) => {
  const user = await requireActiveUser();
  return next({
    ctx: {
      user,
    },
  });
});

export const permissionAction = (permission: Permission) =>
  authedAction.use(async ({ next, ctx }) => {
    requirePermission(ctx.user, permission);
    return next({
      ctx,
    });
  });
