import { SalesNavTabs } from "@/components/sales/SalesNavTabs";

export default function SalesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-6">
      <SalesNavTabs
        deferOnPaths={[
          "/sales",
          "/sales/new",
          "/sales/inventory",
          "/sales/van-stock",
          "/sales/requests/new",
        ]}
      />
      {children}
    </div>
  );
}
