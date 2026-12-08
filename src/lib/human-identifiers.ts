const HUMAN_ID_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

type HumanIdentifierKind = "batch" | "supplierInvoice" | "warehouse";

function randomCharacters(length: number): string {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi || typeof cryptoApi.getRandomValues !== "function") {
    throw new Error("Secure random generation is unavailable.");
  }

  const alphabetLength = HUMAN_ID_ALPHABET.length;
  const unbiasedLimit = Math.floor(256 / alphabetLength) * alphabetLength;
  const characters: string[] = [];

  while (characters.length < length) {
    const bytes = cryptoApi.getRandomValues(
      new Uint8Array(length - characters.length)
    );
    for (const byte of bytes) {
      if (byte >= unbiasedLimit) continue;
      characters.push(HUMAN_ID_ALPHABET[byte % alphabetLength]);
      if (characters.length === length) break;
    }
  }

  return characters.join("");
}

function groupedId(prefix: string): string {
  const token = randomCharacters(8);
  return `${prefix}-${token.slice(0, 4)}-${token.slice(4)}`;
}

export function generateHumanIdentifier(kind: HumanIdentifierKind): string {
  switch (kind) {
    case "batch":
      return groupedId("BATCH");
    case "supplierInvoice":
      return groupedId("SUP-INV");
    case "warehouse":
      return `WH${randomCharacters(8)}`;
  }
}
