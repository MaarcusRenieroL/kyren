export type ImportedPersonRow = {
  name: string;
  email: string | null;
  jobTitle: string;
  department: string | null;
  location: string | null;
  startDate: string | null;
};

export type ParsedPeopleCsv = {
  rows: ImportedPersonRow[];
  error: string | null;
  warnings: string[];
  totalWarnings: number;
};

export const SAMPLE_PEOPLE_CSV = [
  "name,email,job_title,department,location,start_date",
  "Ada Lovelace,ada@example.com,Staff Engineer,Engineering,London,2024-01-15",
  "Grace Hopper,grace@example.com,Engineering Manager,Engineering,New York,2023-06-01",
].join("\n");

const MAX_ROWS = 200;
const MAX_WARNINGS = 20;

function parseCsvLines(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field.trim());
      if (row.some((cell) => cell !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell !== "")) rows.push(row);
  return rows;
}

function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function parsePeopleCsv(text: string): ParsedPeopleCsv {
  const matrix = parseCsvLines(text);
  if (matrix.length === 0) {
    return {
      rows: [],
      error: "There are no people in that CSV.",
      warnings: [],
      totalWarnings: 0,
    };
  }

  const headers = matrix[0]!.map(normalizeHeader);
  const col = (names: string[]) => headers.findIndex((h) => names.includes(h));

  const nameIdx = col(["name", "fullname", "employeename"]);
  if (nameIdx === -1) {
    return {
      rows: [],
      error: 'Missing a "Name" column.',
      warnings: [],
      totalWarnings: 0,
    };
  }

  if (matrix.length < 2) {
    return {
      rows: [],
      error: "There are no people in that CSV.",
      warnings: [],
      totalWarnings: 0,
    };
  }

  const emailIdx = col(["email", "emailaddress", "workemail"]);
  const titleIdx = col(["jobtitle", "title", "role"]);
  const deptIdx = col(["department", "team", "dept"]);
  const locIdx = col(["location", "office", "city"]);
  const startIdx = col(["startdate", "start", "joined", "hiredate"]);

  const warnings: string[] = [];
  let totalWarnings = 0;
  const pushWarning = (msg: string) => {
    totalWarnings += 1;
    if (warnings.length < MAX_WARNINGS) warnings.push(msg);
  };

  const rows: ImportedPersonRow[] = [];
  for (let i = 1; i < matrix.length; i += 1) {
    if (rows.length >= MAX_ROWS) {
      pushWarning(`Only the first ${MAX_ROWS} people are imported at once.`);
      break;
    }

    const cells = matrix[i]!;
    const name = (cells[nameIdx] ?? "").trim().slice(0, 120);
    if (!name) {
      pushWarning(`Line ${i + 1}: no name, skipped.`);
      continue;
    }

    const rawEmail =
      emailIdx >= 0 ? (cells[emailIdx] ?? "").trim().slice(0, 254) : "";
    let email: string | null = null;
    if (rawEmail) {
      if (looksLikeEmail(rawEmail)) {
        email = rawEmail;
      } else {
        pushWarning(`Line ${i + 1}: ignored invalid email "${rawEmail}".`);
      }
    }

    const rawStart = startIdx >= 0 ? (cells[startIdx] ?? "").trim() : "";
    let startDate: string | null = null;
    if (rawStart) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(rawStart)) {
        startDate = rawStart;
      } else {
        pushWarning(`Line ${i + 1}: ignored invalid start date "${rawStart}".`);
      }
    }

    rows.push({
      name,
      email,
      jobTitle:
        titleIdx >= 0 ? (cells[titleIdx] ?? "").trim().slice(0, 120) : "",
      department:
        deptIdx >= 0
          ? (cells[deptIdx] ?? "").trim().slice(0, 120) || null
          : null,
      location:
        locIdx >= 0 ? (cells[locIdx] ?? "").trim().slice(0, 120) || null : null,
      startDate,
    });
  }

  return {
    rows,
    error: rows.length === 0 ? "There are no people in that CSV." : null,
    warnings,
    totalWarnings,
  };
}
