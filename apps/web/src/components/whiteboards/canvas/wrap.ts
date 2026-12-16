export const FONT = "system-ui, -apple-system, Segoe UI, sans-serif";
let measurer: CanvasRenderingContext2D | null = null;

/** Splits text into lines that fit `width`, the way a text box wraps. */
export function wrap(text: string, width: number, fontSize: number) {
  if (!measurer && typeof document !== "undefined") {
    measurer = document.createElement("canvas").getContext("2d");
  }

  const ctx = measurer;

  if (ctx) ctx.font = `${fontSize}px ${FONT}`;

  const measure = (value: string) =>
    ctx ? ctx.measureText(value).width : value.length * fontSize * 0.55;
  const lines: string[] = [];

  for (const paragraph of text.split("\n")) {
    let line = "";

    for (const word of paragraph.split(/(\s+)/)) {
      const next = line + word;

      if (line && measure(next.trimEnd()) > width) {
        lines.push(line.trimEnd());
        line = word.trimStart();
      } else {
        line = next;
      }

      // Break single long tokens (such as URLs) that exceed `width`.
      while (line && measure(line) > width && line.length > 1) {
        let cut = line.length - 1;
        while (cut > 1 && measure(line.slice(0, cut)) > width) {
          cut -= 1;
        }
        lines.push(line.slice(0, cut));
        line = line.slice(cut);
      }
    }

    lines.push(line);
  }

  return lines;
}
