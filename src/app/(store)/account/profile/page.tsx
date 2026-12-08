import { getSession } from "@/lib/auth/session";
import { getCustomerByUserId } from "@/features/storefront/queries";
import { ProfileClient } from "@/components/storefront/ProfileClient";

export default async function CustomerProfilePage() {
  const session = await getSession();
  const userId = session?.user?.id;
  if (!userId) return null;

  const customer = await getCustomerByUserId(userId);
  if (!customer) return null;

  return (
    <ProfileClient
      initial={{
        email: customer.user?.email ?? customer.email ?? "",
        businessName: customer.businessName,
        businessType: customer.businessType,
        contactPerson: customer.contactPerson ?? "",
        phone: customer.phone,
        tin: customer.tin ?? "",
        tradeLicenseNo: customer.tradeLicenseNo ?? "",
      }}
    />
  );
}
