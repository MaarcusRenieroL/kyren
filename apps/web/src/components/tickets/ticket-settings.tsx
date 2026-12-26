"use client";

import { useMemo, useRef, type KeyboardEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";

import { EmptyState } from "@kyren/ui/components/empty-state";
import { PageHeader } from "@kyren/ui/components/page-header";
import { Button } from "@kyren/ui/shadcn/button";
import { usePermission } from "~/src/components/permissions/permission-provider";

import { IntakeForms } from "./intake-forms";
import { KnowledgeBase } from "./knowledge-base";
import { SavedRepliesPanel } from "./saved-replies";
import { SlaTargets } from "./sla-targets";
import { SupportInbox } from "./support-inbox";
import { TicketAssignment } from "./ticket-assignment";

type TabId = "sla" | "inbox" | "assignment" | "replies" | "articles" | "forms";

export function TicketSettings() {
  const canManageSla = usePermission("tickets.manage_sla");
  const canManageInbox = usePermission("tickets.manage_inbox");
  const canManageArticles = usePermission("tickets.manage_articles");
  const canManageForms = usePermission("tickets.manage_forms");

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const tabs = useMemo(() => {
    const items: { id: TabId; label: string }[] = [];
    if (canManageSla) items.push({ id: "sla", label: "Response targets" });
    if (canManageInbox) {
      items.push({ id: "inbox", label: "Email to ticket" });
      items.push({ id: "assignment", label: "Automatic assignment" });
      items.push({ id: "replies", label: "Saved replies" });
    }
    if (canManageArticles)
      items.push({ id: "articles", label: "Help articles" });
    if (canManageForms) items.push({ id: "forms", label: "Intake forms" });
    return items;
  }, [canManageSla, canManageInbox, canManageArticles, canManageForms]);

  const requested = searchParams.get("tab") as TabId | null;
  const activeTab: TabId | null =
    tabs.find((t) => t.id === requested)?.id ?? tabs[0]?.id ?? null;

  const selectTab = (id: TabId) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", id);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (tabs.length === 0) return;
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % tabs.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = tabs.length - 1;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    selectTab(tabs[nextIndex]!.id);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-6">
      <PageHeader
        breadcrumbs={
          <Link
            href="/tickets"
            className="inline-flex items-center gap-1.5 text-sm text-ink-2 transition-colors hover:text-ink hover:underline"
          >
            <ArrowLeftIcon className="size-3.5" aria-hidden />
            Tickets
          </Link>
        }
        title="Ticket settings"
        description="Configure SLA goals, inbound email, routing, templates, help articles, and intake forms."
      />

      {tabs.length === 0 || !activeTab ? (
        <EmptyState
          title="No settings available"
          description="You do not have permission to manage ticket settings."
          action={
            <Button asChild variant="outline">
              <Link href="/tickets">Back to tickets</Link>
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-5">
          <div
            role="tablist"
            aria-label="Ticket settings"
            className="flex flex-wrap gap-1 border-b border-hairline"
          >
            {tabs.map((tab, index) => {
              const active = activeTab === tab.id;
              return (
                <Button
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  variant="custom"
                  key={tab.id}
                  id={`ticket-settings-tab-${tab.id}`}
                  role="tab"
                  aria-selected={active}
                  aria-controls={
                    active ? `ticket-settings-panel-${tab.id}` : undefined
                  }
                  tabIndex={active ? 0 : -1}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                  onClick={() => selectTab(tab.id)}
                  className={`-mb-px rounded-none border-b-2 px-3.5 py-2.5 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    active
                      ? "border-primary font-medium text-ink"
                      : "border-transparent text-ink-2 hover:border-hairline-strong hover:text-ink"
                  }`}
                >
                  {tab.label}
                </Button>
              );
            })}
          </div>

          <div
            id={`ticket-settings-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`ticket-settings-tab-${activeTab}`}
          >
            {activeTab === "sla" ? <SlaTargets embedded /> : null}
            {activeTab === "inbox" ? <SupportInbox embedded /> : null}
            {activeTab === "assignment" ? <TicketAssignment embedded /> : null}
            {activeTab === "replies" ? <SavedRepliesPanel embedded /> : null}
            {activeTab === "articles" ? <KnowledgeBase embedded /> : null}
            {activeTab === "forms" ? <IntakeForms embedded /> : null}
          </div>
        </div>
      )}
    </div>
  );
}
