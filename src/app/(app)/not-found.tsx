import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AlertCircle } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center px-4">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted mb-4">
        <AlertCircle className="h-8 w-8 text-muted-foreground" />
      </div>
      <h2 className="text-xl font-bold tracking-tight mb-2">Page Not Found</h2>
      <p className="text-sm text-muted-foreground max-w-sm mb-6">
        The page or resource you are looking for does not exist or has been moved.
      </p>
      <Link href="/dashboard">
        <Button size="sm">Back to Dashboard</Button>
      </Link>
    </div>
  );
}
