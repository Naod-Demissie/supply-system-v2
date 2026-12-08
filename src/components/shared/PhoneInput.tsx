"use client";

import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  defaultPhoneCountry,
  phoneCountryOptions,
  type PhoneCountryOption,
} from "@/lib/constants/phone-countries";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface PhoneInputProps {
  id: string;
  ariaLabel: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: React.FocusEventHandler<HTMLInputElement>;
  inputRef?: React.Ref<HTMLInputElement>;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
}

function countryForPhone(value: string): PhoneCountryOption {
  if (!value.startsWith("+")) return defaultPhoneCountry;

  const matchingCountry = [...phoneCountryOptions]
    .sort((left, right) => right.code.length - left.code.length)
    .find((country) => value.startsWith(country.code));

  return matchingCountry ?? defaultPhoneCountry;
}

function getCountryIso2(flag: string): string {
  const chars = Array.from(flag);
  if (chars.length >= 2) {
    const first = chars[0].codePointAt(0);
    const second = chars[1].codePointAt(0);
    if (
      first &&
      second &&
      first >= 0x1f1e6 &&
      first <= 0x1f1ff &&
      second >= 0x1f1e6 &&
      second <= 0x1f1ff
    ) {
      return String.fromCharCode(
        first - 0x1f1e6 + 65,
        second - 0x1f1e6 + 65
      ).toLowerCase();
    }
  }
  return "";
}

function CountryFlagIcon({
  flag,
  name,
  className,
}: {
  flag: string;
  name: string;
  className?: string;
}) {
  const iso = getCountryIso2(flag);
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[2px]",
        className
      )}
    >
      {iso ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`https://flagcdn.com/w40/${iso}.png`}
          srcSet={`https://flagcdn.com/w80/${iso}.png 2x`}
          alt={name}
          width={20}
          height={15}
          className="h-3.5 w-5 rounded-[2px] object-cover shadow-xs"
          loading="lazy"
        />
      ) : (
        <span aria-hidden="true">{flag}</span>
      )}
    </span>
  );
}

function numberForCountry(value: string, country: PhoneCountryOption): string {
  const normalized = value.replace(/[^\d+]/g, "");
  if (normalized.startsWith(country.code)) {
    return normalized.slice(country.code.length).replace(/\D/g, "");
  }

  const digits = normalized.replace(/\D/g, "");
  if (country.code === "+251" && digits.startsWith("0")) {
    return digits.slice(1);
  }
  return digits;
}

export function PhoneInput({
  id,
  ariaLabel,
  value,
  onChange,
  onBlur,
  inputRef,
  disabled = false,
  invalid = false,
  className,
}: PhoneInputProps) {
  const [selectedCountryState, setSelectedCountryState] = useState(() =>
    countryForPhone(value)
  );
  const selectedCountry = value
    ? countryForPhone(value)
    : selectedCountryState;
  const [countrySearch, setCountrySearch] = useState("");
  const [isCountryMenuOpen, setIsCountryMenuOpen] = useState(false);

  const filteredCountries = useMemo(() => {
    const searchTerm = countrySearch.trim().toLowerCase();
    if (!searchTerm) return phoneCountryOptions;
    return phoneCountryOptions.filter(
      (country) =>
        country.name.toLowerCase().includes(searchTerm) ||
        country.code.includes(searchTerm)
    );
  }, [countrySearch]);

  const nationalNumber = numberForCountry(value, selectedCountry);
  const maxNationalDigits = 15 - (selectedCountry.code.length - 1);

  function handleNumberChange(inputValue: string) {
    let digits = inputValue.replace(/\D/g, "");
    const pastedValue = inputValue.trim().replace(/[().\s-]/g, "");
    if (pastedValue.startsWith(selectedCountry.code)) {
      digits = pastedValue.slice(selectedCountry.code.length).replace(/\D/g, "");
    } else if (selectedCountry.code === "+251" && digits.startsWith("0")) {
      digits = digits.slice(1);
    }
    digits = digits.slice(0, maxNationalDigits);
    onChange(digits ? `${selectedCountry.code}${digits}` : "");
  }

  function handleCountrySelect(country: PhoneCountryOption) {
    setSelectedCountryState(country);
    const digits = nationalNumber.slice(0, 15 - (country.code.length - 1));
    onChange(digits ? `${country.code}${digits}` : "");
    setCountrySearch("");
    setIsCountryMenuOpen(false);
  }

  return (
    <div
      className={cn(
        "flex h-11 min-w-0 items-center rounded-full border border-input bg-transparent focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50",
        invalid && "border-destructive focus-within:ring-destructive/20",
        disabled && "pointer-events-none opacity-50",
        className
      )}
    >
      <Popover
        open={isCountryMenuOpen}
        onOpenChange={(open) => {
          setIsCountryMenuOpen(open);
          if (!open) setCountrySearch("");
        }}
      >
        <PopoverTrigger
          type="button"
          disabled={disabled}
          aria-label={`${ariaLabel} country code: ${selectedCountry.name} ${selectedCountry.code}`}
          className="flex h-full shrink-0 items-center gap-1.5 rounded-l-full px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <CountryFlagIcon
            flag={selectedCountry.flag}
            name={selectedCountry.name}
          />
          <span className="text-xs text-muted-foreground">
            {selectedCountry.code}
          </span>
          <ChevronDown className="h-3 w-3 text-muted-foreground" />
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-[min(20rem,calc(100vw-2rem))] p-2"
        >
          <Input
            value={countrySearch}
            onChange={(event) => setCountrySearch(event.target.value)}
            placeholder={"Search..."}
            aria-label={"Search..."}
            className="h-8 text-xs"
          />
          <div className="max-h-60 overflow-y-auto">
            {filteredCountries.map((country) => (
              <button
                key={`${country.name}-${country.code}`}
                type="button"
                onClick={() => handleCountrySelect(country)}
                className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <CountryFlagIcon flag={country.flag} name={country.name} />
                  <span className="truncate">{country.name}</span>
                </span>
                <span className="ml-3 shrink-0 font-mono text-muted-foreground">
                  {country.code}
                </span>
              </button>
            ))}
          </div>
        </PopoverContent>
      </Popover>
      <input
        ref={inputRef}
        id={id}
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        value={nationalNumber}
        onChange={(event) => handleNumberChange(event.target.value)}
        onBlur={onBlur}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-label={ariaLabel}
        maxLength={maxNationalDigits}
        className="h-full min-w-0 flex-1 rounded-r-full bg-transparent px-2 py-1 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed"
      />
    </div>
  );
}
