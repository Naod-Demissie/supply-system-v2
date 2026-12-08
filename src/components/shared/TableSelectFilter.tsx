"use client";

import React from "react";
import Image from "next/image";
import { PlusCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
} from "@/components/ui/select";

export interface TableSelectFilterOption {
  label: string;
  value: string;
  icon?: string | React.ReactNode;
}

export interface TableSelectFilterGroup {
  label: string;
  options: TableSelectFilterOption[];
}

export interface TableSelectFilterProps {
  label: string;
  value: string;
  options?: TableSelectFilterOption[];
  groups?: TableSelectFilterGroup[];
  onValueChange: (value: string) => void;
}

export function TableSelectFilter({
  label,
  value,
  options,
  groups,
  onValueChange,
}: TableSelectFilterProps) {
  // Aggregate all options to easily find selectedOption
  const allOptions: TableSelectFilterOption[] = React.useMemo(() => {
    const list: TableSelectFilterOption[] = [];
    if (options) list.push(...options);
    if (groups) {
      for (const g of groups) {
        list.push(...g.options);
      }
    }
    return list;
  }, [options, groups]);

  const selectedOption = allOptions.find((option) => option.value === value);
  const isSelected = Boolean(selectedOption && value !== "ALL");

  return (
    <Select
      value={value}
      onValueChange={(nextValue) => onValueChange(nextValue ?? "ALL")}
    >
      <SelectTrigger className="h-8 w-full border border-dashed border-input bg-card font-sans text-xs sm:w-auto max-sm:h-11 max-sm:text-sm shadow-2xs hover:bg-muted/50">
        <PlusCircle className="mr-1 h-4 w-4 shrink-0" />
        <span className="whitespace-nowrap">{label}</span>
        {isSelected && selectedOption && (
          <>
            <Separator orientation="vertical" className="mx-1.5 h-4" />
            <Badge
              variant="secondary"
              className="max-w-44 flex items-center gap-1.5 truncate rounded-full px-2 font-sans"
            >
              {selectedOption.icon && (
                typeof selectedOption.icon === "string" ? (
                  <Image
                    src={selectedOption.icon}
                    alt=""
                    width={14}
                    height={14}
                    className="h-3.5 w-3.5 object-contain shrink-0"
                  />
                ) : (
                  selectedOption.icon
                )
              )}
              <span className="truncate">{selectedOption.label}</span>
            </Badge>
          </>
        )}
      </SelectTrigger>
      <SelectContent align="start" className="font-sans min-w-[200px]">
        {options &&
          options.map((option) => (
            <SelectItem
              key={option.value}
              value={option.value}
              className="text-xs flex items-center gap-2"
            >
              {option.icon && (
                typeof option.icon === "string" ? (
                  <Image
                    src={option.icon}
                    alt=""
                    width={16}
                    height={16}
                    className="h-4 w-4 object-contain shrink-0"
                  />
                ) : (
                  option.icon
                )
              )}
              <span>{option.label}</span>
            </SelectItem>
          ))}

        {groups &&
          groups.map((group, groupIdx) => (
            <React.Fragment key={group.label}>
              {groupIdx > 0 && <SelectSeparator />}
              <SelectGroup>
                <SelectLabel className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {group.label}
                </SelectLabel>
                {group.options.map((option) => (
                  <SelectItem
                    key={option.value}
                    value={option.value}
                    className="text-xs flex items-center gap-2"
                  >
                    {option.icon && (
                      typeof option.icon === "string" ? (
                        <Image
                          src={option.icon}
                          alt=""
                          width={16}
                          height={16}
                          className="h-4 w-4 object-contain shrink-0"
                        />
                      ) : (
                        option.icon
                      )
                    )}
                    <span>{option.label}</span>
                  </SelectItem>
                ))}
              </SelectGroup>
            </React.Fragment>
          ))}
      </SelectContent>
    </Select>
  );
}
