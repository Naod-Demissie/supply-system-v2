export interface EthiopianRegion {
  id: string;
  nameEn: string;
  nameAm: string;
  nameOm: string;
  isCity?: boolean;
}

export const ETHIOPIAN_REGIONS: EthiopianRegion[] = [
  { id: "addis_ababa", nameEn: "Addis Ababa", nameAm: "አዲስ አበባ", nameOm: "Finfinnee", isCity: true },
  { id: "dire_dawa", nameEn: "Dire Dawa", nameAm: "ድሬዳዋ", nameOm: "Dirre Dhawaa", isCity: true },
  { id: "afar", nameEn: "Afar", nameAm: "ዓፋር", nameOm: "Afaar" },
  { id: "amhara", nameEn: "Amhara", nameAm: "አማራ", nameOm: "Amaara" },
  { id: "benishangul_gumuz", nameEn: "Benishangul-Gumuz", nameAm: "ቤንሻንጉል ጉሙዝ", nameOm: "Benishaangul Gumuz" },
  { id: "central_ethiopia", nameEn: "Central Ethiopia", nameAm: "ማዕከላዊ ኢትዮጵያ", nameOm: "Itoophiyaa Gidduugaleessaa" },
  { id: "gambela", nameEn: "Gambela", nameAm: "ጋምቤላ", nameOm: "Gambeele" },
  { id: "harari", nameEn: "Harari", nameAm: "ሐረሪ", nameOm: "Hararii" },
  { id: "oromia", nameEn: "Oromia", nameAm: "ኦሮሚያ", nameOm: "Oromiyaa" },
  { id: "sidama", nameEn: "Sidama", nameAm: "ሲዳማ", nameOm: "Sidaama" },
  { id: "somali", nameEn: "Somali", nameAm: "ሶማሌ", nameOm: "Somaalee" },
  { id: "south_ethiopia", nameEn: "South Ethiopia", nameAm: "ደቡብ ኢትዮጵያ", nameOm: "Itoophiyaa Kibbaa" },
  { id: "south_west_ethiopia", nameEn: "South West Ethiopia Peoples", nameAm: "የደቡብ ምዕራብ ኢትዮጵያ ሕዝቦች", nameOm: "Saboota Itoophiyaa Kibba Lixa" },
  { id: "tigray", nameEn: "Tigray", nameAm: "ትግራይ", nameOm: "Tigraay" },
];

export interface EthiopianAddress {
  region?: string | null;
  zone?: string | null;
  woreda?: string | null;
  kebele?: string | null;
  street?: string | null;
}

export function formatEthiopianAddress(address: EthiopianAddress, locale: string = "en"): string {
  const parts: string[] = [];
  if (address.street) parts.push(address.street);
  if (address.kebele) parts.push(`Kebele ${address.kebele}`);
  if (address.woreda) parts.push(`Woreda ${address.woreda}`);
  if (address.zone) parts.push(address.zone);
  if (address.region) {
    const regionObj = ETHIOPIAN_REGIONS.find(
      (r) => r.id === address.region || r.nameEn.toLowerCase() === address.region?.toLowerCase()
    );
    if (regionObj) {
      if (locale === "am") parts.push(regionObj.nameAm);
      else if (locale === "om") parts.push(regionObj.nameOm);
      else parts.push(regionObj.nameEn);
    } else {
      parts.push(address.region);
    }
  }
  return parts.join(", ");
}

export function formatEthiopianPhone(phone: string): string {
  const cleaned = phone.replace(/\s+/g, "");
  if (cleaned.startsWith("+251") && cleaned.length === 13) {
    return `${cleaned.slice(0, 4)} ${cleaned.slice(4, 6)} ${cleaned.slice(6, 9)} ${cleaned.slice(9)}`;
  }
  if (cleaned.startsWith("0") && cleaned.length === 10) {
    return `${cleaned.slice(0, 2)} ${cleaned.slice(2, 5)} ${cleaned.slice(5, 7)} ${cleaned.slice(7)}`;
  }
  return phone;
}

export function formatTIN(tin: string): string {
  const cleaned = tin.replace(/\D/g, "");
  if (cleaned.length === 10) {
    return `${cleaned.slice(0, 3)}-${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
  }
  return tin;
}
