import { notFound } from "next/navigation";
import { isSystemInitialized } from "@/features/setup/queries";
import { SetupWizard } from "@/features/setup/components/setup-wizard";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  const initialized = await isSystemInitialized();

  if (initialized) {
    notFound();
  }

  return <SetupWizard />;
}
