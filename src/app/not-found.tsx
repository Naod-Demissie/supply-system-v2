import Link from "next/link";
import { AlertCircle } from "lucide-react";

export default function RootNotFound() {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background text-foreground flex items-center justify-center p-4">
        <div className="w-full max-w-md mx-auto my-12 p-8 bg-card border rounded-xl text-center space-y-4 shadow-sm">
          <div className="h-14 w-14 rounded-full bg-muted flex items-center justify-center mx-auto text-muted-foreground">
            <AlertCircle className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold tracking-tight">404 — Page Not Found</h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              The page or resource you are looking for does not exist or has been moved.
            </p>
          </div>
          <div className="pt-2">
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center rounded-lg bg-primary text-primary-foreground font-medium text-sm px-4 py-2 hover:bg-primary/90 transition-colors"
            >
              Back to Dashboard
            </Link>
          </div>
        </div>
      </body>
    </html>
  );
}
