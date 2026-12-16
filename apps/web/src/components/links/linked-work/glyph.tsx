import { FileTextIcon, MessageSquareIcon } from "lucide-react";
import { StatusGlyph } from "@kyren/ui/components/status-glyph";
import type { Item } from "./types";

export function Glyph({ item }: { item: Pick<Item, "type" | "status"> }) {
  if (item.type === "task") {
    return <StatusGlyph status={item.status ?? "todo"} size={13} decorative />;
  }
  if (item.type === "message") {
    return (
      <MessageSquareIcon className="size-3.5 text-ink-3" aria-hidden="true" />
    );
  }
  return <FileTextIcon className="size-3.5 text-ink-3" aria-hidden="true" />;
}
