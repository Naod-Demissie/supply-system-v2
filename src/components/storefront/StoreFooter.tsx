import { BRAND } from "@/config/brand";
import Link from "next/link";

export function StoreFooter({
  companyName,
  phone,
  email,
  address,
}: {
  companyName: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
}) {
  return (
    <footer className="border-t bg-card text-card-foreground mt-16">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-10 sm:grid-cols-3 sm:px-6">
        <div className="space-y-2">
          <h3 className="text-base font-bold">{companyName}</h3>
          <p className="text-xs text-muted-foreground">{BRAND.description}</p>
        </div>
        <div className="space-y-2 text-xs">
          <h4 className="font-semibold">Quick Links</h4>
          <ul className="space-y-1 text-muted-foreground">
            <li><Link href="/shop" className="hover:underline">Shop All Products</Link></li>
            <li><Link href="/login" className="hover:underline">Sign In</Link></li>
            <li><Link href="/register" className="hover:underline">Create Business Account</Link></li>
          </ul>
        </div>
        <div className="space-y-1.5 text-xs text-muted-foreground">
          <h4 className="font-semibold text-foreground">Contact</h4>
          <p>{phone || BRAND.contact.phone}</p>
          <p>{email || BRAND.contact.email}</p>
          <p>{address || BRAND.contact.address}</p>
        </div>
      </div>
      <div className="border-t py-4 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} {companyName}. All rights reserved.
      </div>
    </footer>
  );
}
