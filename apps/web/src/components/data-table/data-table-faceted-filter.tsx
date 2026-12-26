"use client";

import { useMemo, useState, type ReactNode } from "react";
import { CheckIcon, PlusCircleIcon } from "lucide-react";

import { cn } from "@kyren/ui/lib/utils";
import { Badge } from "@kyren/ui/shadcn/badge";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@kyren/ui/shadcn/popover";
import { Separator } from "@kyren/ui/shadcn/separator";

export type FacetedFilterOption = {
  label: string;
  value: string;
  icon?: ReactNode;
  count?: number;
};

export function DataTableFacetedFilter({
  title,
  options,
  selectedValues,
  onSelectionChange,
}: {
  title: string;
  options: FacetedFilterOption[];
  selectedValues: Set<string>;
  onSelectionChange: (next: Set<string>) => void;
}) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return options;
    return options.filter((option) =>
      option.label.toLowerCase().includes(needle),
    );
  }, [options, query]);

  const toggle = (value: string) => {
    const next = new Set(selectedValues);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    onSelectionChange(next);
  };

  return (
    <Popover
      onOpenChange={(open) => {
        if (!open) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 border-dashed bg-surface px-2.5 text-xs font-medium"
        >
          <PlusCircleIcon className="size-3.5 text-ink-3" aria-hidden="true" />
          <span>{title}</span>
          {selectedValues.size > 0 ? (
            <>
              <Separator orientation="vertical" className="mx-0.5 h-4" />
              <Badge
                variant="secondary"
                className="rounded-sm px-1 font-mono text-[10px] font-normal lg:hidden"
              >
                {selectedValues.size}
              </Badge>
              <div className="hidden items-center gap-1 lg:flex">
                {selectedValues.size > 2 ? (
                  <Badge
                    variant="secondary"
                    className="rounded-sm px-1.5 font-mono text-[10px] font-normal"
                  >
                    {selectedValues.size} selected
                  </Badge>
                ) : (
                  options
                    .filter((opt) => selectedValues.has(opt.value))
                    .map((opt) => (
                      <Badge
                        key={opt.value}
                        variant="secondary"
                        className="rounded-sm px-1.5 text-[10px] font-normal"
                      >
                        {opt.label}
                      </Badge>
                    ))
                )}
              </div>
            </>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56 p-0">
        <div className="border-b border-hairline p-2">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={title}
            aria-label={`Search ${title.toLowerCase()}`}
            className="h-7 border-0 bg-transparent px-1.5 text-xs shadow-none focus-visible:ring-0"
          />
        </div>
        <div
          role="listbox"
          aria-label={title}
          aria-multiselectable="true"
          className="max-h-60 overflow-y-auto p-1"
        >
          {filtered.length === 0 ? (
            <p className="py-4 text-center text-xs text-ink-3">
              No results found.
            </p>
          ) : (
            filtered.map((option) => {
              const isSelected = selectedValues.has(option.value);
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => toggle(option.value)}
                  className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs text-ink outline-none hover:bg-hover focus-visible:bg-hover"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex size-4 shrink-0 items-center justify-center rounded-sm border border-hairline-strong",
                      isSelected
                        ? "border-signal bg-signal text-on-signal"
                        : "opacity-60",
                    )}
                  >
                    {isSelected ? <CheckIcon className="size-3" /> : null}
                  </span>
                  {option.icon ? (
                    <span className="shrink-0 text-ink-2">{option.icon}</span>
                  ) : null}
                  <span className="min-w-0 flex-1 truncate">
                    {option.label}
                  </span>
                  {option.count !== undefined ? (
                    <span className="ml-auto font-mono text-[11px] text-ink-3">
                      {option.count}
                    </span>
                  ) : null}
                </button>
              );
            })
          )}
        </div>
        {selectedValues.size > 0 ? (
          <div className="border-t border-hairline p-1">
            <button
              type="button"
              onClick={() => onSelectionChange(new Set())}
              className="w-full rounded-sm py-1.5 text-center text-xs text-ink-2 hover:bg-hover hover:text-ink"
            >
              Clear filters
            </button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
