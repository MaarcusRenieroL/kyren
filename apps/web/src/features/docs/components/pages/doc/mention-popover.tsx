"use client";

import { Input } from "@kyren/ui/shadcn/input";
import { Button } from "@kyren/ui/shadcn/button";
import { FC, useEffect, useMemo, useRef, useState } from "react";
import { FileTextIcon, SearchIcon, XIcon } from "lucide-react";

import { useTrpcClient } from "@kyren/api/react";
import { cn } from "@kyren/ui/lib/utils";
import { StatusGlyph } from "@kyren/ui/components/status-glyph";
import { ActorAvatar } from "~/src/components/actor-avatar";

export type MentionItem = {
  type: "task" | "member" | "doc";
  id: string;
  title: string;
  subtitle?: string;
  link: string;
  status?: string;
  avatar?: string;
};

interface MentionPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (item: MentionItem) => void;
  position?: { top: number; left: number };
}

export const MentionPopover: FC<MentionPopoverProps> = ({
  isOpen,
  onClose,
  onSelect,
  position,
}) => {
  const trpc = useTrpcClient();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"all" | "task" | "member" | "doc">("all");
  const [tasks, setTasks] = useState<
    Array<{ id: string; key: string; name: string; status: string }>
  >([]);
  const [members, setMembers] = useState<
    Array<{ id: string; name: string | null; email: string }>
  >([]);
  const [docs, setDocs] = useState<
    Array<{ id: string; slug: string; title: string }>
  >([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    let active = true;
    setIsLoading(true);
    inputRef.current?.focus();

    // Fetch tasks, members, and docs in parallel
    void Promise.all([
      trpc.task.getTasksByOrgId
        .query({})
        .then((res) => {
          if (active) setTasks(res ?? []);
        })
        .catch(() => {
          if (active) setTasks([]);
        }),
      trpc.member.getMembers
        .query()
        .then((res) => {
          if (active) setMembers(res ?? []);
        })
        .catch(() => {
          if (active) setMembers([]);
        }),
      trpc.docs.getAll
        .query({})
        .then((res) => {
          if (active) setDocs(res ?? []);
        })
        .catch(() => {
          if (active) setDocs([]);
        }),
    ]).finally(() => {
      if (active) setIsLoading(false);
    });

    return () => {
      active = false;
    };
  }, [isOpen, trpc]);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        onClose();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isOpen, onClose]);

  const items: MentionItem[] = useMemo(() => {
    const list: MentionItem[] = [];
    const q = query.toLowerCase().trim();

    if (tab === "all" || tab === "task") {
      for (const t of tasks) {
        if (
          !q ||
          t.key.toLowerCase().includes(q) ||
          t.name.toLowerCase().includes(q)
        ) {
          list.push({
            type: "task",
            id: t.id,
            title: `${t.key}: ${t.name}`,
            subtitle: `Task · ${t.status}`,
            link: `/tasks/${t.key}`,
            status: t.status,
          });
        }
      }
    }

    if (tab === "all" || tab === "member") {
      for (const m of members) {
        const memberName = m.name || m.email;
        if (!q || memberName.toLowerCase().includes(q)) {
          list.push({
            type: "member",
            id: m.id,
            title: memberName,
            subtitle: "Teammate",
            link: "/settings/organization/members",
            avatar: memberName,
          });
        }
      }
    }

    if (tab === "all" || tab === "doc") {
      for (const d of docs) {
        if (
          !q ||
          d.title.toLowerCase().includes(q) ||
          d.slug.toLowerCase().includes(q)
        ) {
          list.push({
            type: "doc",
            id: d.id,
            title: d.title,
            subtitle: "Document",
            link: `/docs/${d.slug}`,
          });
        }
      }
    }

    return list.slice(0, 30);
  }, [query, tab, tasks, members, docs]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [items]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (items.length === 0) return;
      setSelectedIndex((prev) => (prev + 1) % items.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (items.length === 0) return;
      setSelectedIndex((prev) => (prev - 1 + items.length) % items.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (items[selectedIndex]) {
        onSelect(items[selectedIndex]);
      }
    }
  };

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-label="Mention a task, member, or doc"
      style={position ? { top: position.top, left: position.left } : undefined}
      className="absolute top-12 left-4 z-50 flex w-[380px] max-w-[calc(100vw-2rem)] flex-col rounded-2xl border border-hairline bg-surface p-2 shadow-lg transition-all dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)]"
      onKeyDown={handleKeyDown}
    >
      {/* Search Header */}
      <div className="relative flex items-center border-b border-hairline/80 px-2.5 pb-2">
        <SearchIcon className="size-3.5 text-ink-3 shrink-0" />
        <Input
          appearance="native"
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Mention task, teammate, or doc"
          placeholder="Mention task, teammate, or doc..."
          className="ml-2 w-full bg-transparent text-xs text-ink placeholder:text-ink-3 outline-none"
        />
        {query ? (
          <Button
            variant="custom"
            type="button"
            onClick={() => setQuery("")}
            className="p-0.5 text-ink-3 hover:text-ink transition-colors cursor-pointer"
          >
            <XIcon className="size-3" />
          </Button>
        ) : (
          <Button
            variant="custom"
            type="button"
            onClick={onClose}
            className="p-0.5 text-ink-3 hover:text-ink transition-colors cursor-pointer"
          >
            <XIcon className="size-3" />
          </Button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1 px-1 pt-1.5 pb-1">
        {(
          [
            ["all", "All"],
            ["task", "Tasks"],
            ["member", "People"],
            ["doc", "Docs"],
          ] as const
        ).map(([id, label]) => (
          <Button
            variant="custom"
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              "rounded-lg px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer",
              tab === id
                ? "bg-ink text-ink-inverse font-semibold"
                : "text-ink-3 hover:bg-hover hover:text-ink",
            )}
          >
            {label}
          </Button>
        ))}
      </div>

      {/* Items List */}
      <div className="max-h-60 overflow-y-auto divide-y divide-hairline/40 py-1">
        {isLoading && items.length === 0 ? (
          <div className="py-6 text-center text-xs text-ink-3">Loading…</div>
        ) : items.length === 0 ? (
          <div className="py-6 text-center text-xs text-ink-3">
            No matching tasks, teammates, or docs.
          </div>
        ) : (
          items.map((item, index) => (
            <Button
              variant="custom"
              key={`${item.type}-${item.id}`}
              type="button"
              onClick={() => onSelect(item)}
              onMouseEnter={() => setSelectedIndex(index)}
              className={cn(
                "flex w-full items-center gap-2.5 px-2.5 py-2 text-left transition-colors cursor-pointer rounded-xl",
                index === selectedIndex ? "bg-hover text-ink" : "text-ink-2",
              )}
            >
              {item.type === "task" ? (
                <div className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-sunken border border-hairline">
                  <StatusGlyph status={item.status ?? "todo"} size={12} />
                </div>
              ) : item.type === "member" ? (
                <div className="shrink-0">
                  <ActorAvatar name={item.avatar ?? item.title} size={24} />
                </div>
              ) : (
                <div className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-tint-docs text-ink">
                  <FileTextIcon className="size-3" />
                </div>
              )}

              <div className="flex flex-col min-w-0 flex-1">
                <span className="truncate text-xs font-medium text-ink">
                  {item.title}
                </span>
                <span className="truncate text-[10px] text-ink-3">
                  {item.subtitle}
                </span>
              </div>
            </Button>
          ))
        )}
      </div>
    </div>
  );
};
