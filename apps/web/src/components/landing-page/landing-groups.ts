import { moduleRegistry } from "@kyren/modules";

// name, monogram, line, live, desktop columns, desktop rows, mobile columns, preview, tint override
export type ModuleTile = [
  string,
  string,
  string,
  boolean,
  number,
  number,
  number,
  string?,
  string?,
];

function tile(
  id: string,
  code: string,
  cols: number,
  preview?: string,
): ModuleTile {
  const mod = moduleRegistry.find((entry) => entry.id === id);
  if (!mod) throw new Error(`Unknown workspace module: ${id}`);
  return [mod.name, code, mod.description, true, cols, 1, 2, preview];
}

export const GROUPS: Array<[string, string, ModuleTile[]]> = [
  [
    "Work",
    "var(--sky)",
    [
      tile("projects", "Pr", 6, "proj"),
      tile("tasks", "Ta", 6, "tasks"),
      tile("dashboard", "Db", 12, "dashboard"),
    ],
  ],
  [
    "Knowledge",
    "var(--lav)",
    [
      tile("docs", "Dc", 6, "docs"),
      tile("files", "Fl", 6, "files"),
      tile("whiteboards", "Wb", 12, "whiteboards"),
    ],
  ],
  [
    "Talk",
    "var(--peach)",
    [
      tile("chat", "Ch", 6, "chat"),
      tile("mail", "Ms", 6, "mail"),
      tile("calendar", "Ca", 6, "calendar"),
      tile("tickets", "Tk", 6, "tickets"),
    ],
  ],
  [
    "Company",
    "var(--mint)",
    [
      tile("settings", "St", 6, "roles"),
      tile("admin", "Ad", 6, "admin"),
      tile("hr", "HR", 6, "hr"),
      tile("payroll", "Py", 6, "payroll"),
    ],
  ],
];
