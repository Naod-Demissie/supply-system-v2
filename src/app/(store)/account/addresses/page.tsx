import { getSession } from "@/lib/auth/session";
import { getCustomerByUserId } from "@/features/storefront/queries";
import { AddressesClient } from "@/components/storefront/AddressesClient";

export default async function CustomerAddressesPage() {
  const session = await getSession();
  const userId = session?.user?.id;
  if (!userId) return null;

  const customer = await getCustomerByUserId(userId);
  if (!customer) return null;

  return <AddressesClient addresses={customer.addresses} />;
}
