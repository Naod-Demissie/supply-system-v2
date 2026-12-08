import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { admin, bearer } from "better-auth/plugins";
import { db } from "@/lib/db";
import { sendPasswordResetEmail } from "@/lib/email/templates";
import { env } from "@/lib/env";

const getBaseURL = (): string => {
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return env.BETTER_AUTH_URL;
};

export const auth = betterAuth({
  database: prismaAdapter(db, {
    provider: "postgresql",
  }),
  secret: env.BETTER_AUTH_SECRET,
  baseURL: getBaseURL(),
  trustedOrigins: async (request) => {
    const defaultOrigins = [
      "https://*.vercel.app",
      "http://localhost:3000",
      "supplysystemmobile://",
      env.BETTER_AUTH_URL,
      env.NEXT_PUBLIC_APP_URL,
    ];
    if (request) {
      const origin = request.headers.get("origin") || request.headers.get("referer");
      if (origin) {
        try {
          const parsed = new URL(origin);
          if (
            parsed.hostname.endsWith(".vercel.app") ||
            parsed.hostname === "localhost" ||
            parsed.hostname === "127.0.0.1"
          ) {
            return [...defaultOrigins, parsed.origin];
          }
        } catch {
          // ignore invalid origin header
        }
      }
    }
    return defaultOrigins;
  },
  emailAndPassword: {
    enabled: true,
    // No public sign-up; users are created by Admin/System Admin or via /setup
    disableSignUp: true,
    minPasswordLength: 8,
    sendResetPassword: async ({ user, url }) => {
      await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        url,
      });
    },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 120,
  },
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60, // 5 minutes
    },
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "SALES",
        input: false,
      },
      isActive: {
        type: "boolean",
        required: false,
        defaultValue: true,
        input: false,
      },
      phone: {
        type: "string",
        required: false,
        input: false,
      },
      locale: {
        type: "string",
        required: false,
        defaultValue: "en",
        input: false,
      },
      calendarPref: {
        type: "string",
        required: false,
        defaultValue: "ETHIOPIAN",
        input: false,
      },
    },
  },
  plugins: [
    admin({
      defaultRole: "SALES",
    }),
    bearer(),
  ],
});
