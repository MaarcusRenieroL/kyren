import { AlignCenterIcon, AlignLeftIcon, AlignRightIcon } from "lucide-react";
import { FieldSet, FieldLegend } from "@kyren/ui/shadcn/field";
import { Label } from "@kyren/ui/shadcn/label";
import { Checkbox } from "@kyren/ui/shadcn/checkbox";
import { Input } from "@kyren/ui/shadcn/input";
import { Button } from "@kyren/ui/shadcn/button";
import { boardTheme } from "@kyren/ui/lib/theme-colors";
import { fills, palette, stickyColors, type El } from "../canvas/model";
import type { BoardStyle } from "./editor-types";

export function EditorStyleFields({
  style,
  single,
  linearSingle,
  selection,
  restyle,
  onElbowToggle,
}: {
  style: BoardStyle;
  single: El | null;
  linearSingle: El | null;
  selection: El[];
  restyle: (diff: Partial<El>) => void;
  onElbowToggle: (elbow: boolean) => void;
}) {
  const opacityValues = new Set(
    selection.map((el) => Math.round((el.opacity ?? 1) * 100)),
  );
  const mixedOpacity = selection.length > 1 && opacityValues.size > 1;
  const opacityPct =
    selection.length === 1
      ? Math.round((selection[0]!.opacity ?? 1) * 100)
      : opacityValues.size === 1
        ? [...opacityValues][0]!
        : 100;
  const activeAlign =
    single?.align ?? (single?.type === "text" ? "left" : "center");

  return (
    <>
      <FieldSet className="flex flex-col gap-1.5">
        <FieldLegend className="mb-1 text-ink-2">Stroke</FieldLegend>
        <div className="flex flex-wrap gap-1.5">
          {palette.map((colour) => (
            <Button
              variant="custom"
              key={colour}
              type="button"
              aria-label={`Stroke ${colour}`}
              aria-pressed={(single?.color ?? style.color) === colour}
              onClick={() => restyle({ color: colour })}
              className={`size-6 rounded-full border-2 ${(single?.color ?? style.color) === colour ? "border-ink" : "border-hairline"}`}
              style={{
                background: colour === "ink" ? "currentColor" : colour,
              }}
            />
          ))}
        </div>
      </FieldSet>
      {single?.type !== "sticky" ? (
        <FieldSet className="flex flex-col gap-1.5">
          <FieldLegend className="mb-1 text-ink-2">Fill</FieldLegend>
          <div className="flex flex-wrap gap-1.5">
            {fills.map((colour) => (
              <Button
                variant="custom"
                key={colour}
                type="button"
                aria-label={colour === "none" ? "No fill" : `Fill ${colour}`}
                aria-pressed={(single?.fill ?? style.fill) === colour}
                onClick={() => restyle({ fill: colour })}
                className={`size-6 rounded-md border-2 ${(single?.fill ?? style.fill) === colour ? "border-ink" : "border-hairline"}`}
                style={{
                  background:
                    colour === "none"
                      ? `repeating-conic-gradient(${boardTheme.checker} 0 25%, transparent 0 50%) 0 0 / 8px 8px`
                      : colour,
                }}
              />
            ))}
          </div>
        </FieldSet>
      ) : null}
      <FieldSet className="flex items-center gap-1.5">
        <FieldLegend className="mb-1 text-ink-2">Stroke width</FieldLegend>
        {[1, 2, 4, 8].map((width) => (
          <Button
            key={width}
            size="sm"
            variant={
              (single?.strokeWidth ?? style.strokeWidth) === width
                ? "secondary"
                : "ghost"
            }
            aria-label={`Width ${width}`}
            onClick={() => restyle({ strokeWidth: width })}
          >
            <span
              className="block w-5 rounded-full bg-ink"
              style={{ height: Math.max(1, width / 1.5) }}
            />
          </Button>
        ))}
      </FieldSet>
      <FieldSet className="flex items-center gap-1.5">
        <FieldLegend className="mb-1 text-ink-2">Line</FieldLegend>
        {(["solid", "dashed", "dotted"] as const).map((dash) => (
          <Button
            key={dash}
            size="sm"
            variant={
              (single?.dash ?? style.dash) === dash ? "secondary" : "ghost"
            }
            onClick={() => restyle({ dash })}
          >
            {dash}
          </Button>
        ))}
      </FieldSet>
      <FieldSet className="flex-row flex flex-wrap items-center gap-1.5">
        <FieldLegend className="mb-1 text-ink-2">Text size</FieldLegend>
        {[14, 18, 28, 44].map((size, i) => (
          <Button
            key={size}
            size="sm"
            variant={
              (single?.fontSize ?? style.fontSize) === size
                ? "secondary"
                : "ghost"
            }
            aria-label={`Text size ${["small", "medium", "large", "huge"][i]}`}
            onClick={() => restyle({ fontSize: size })}
          >
            {["S", "M", "L", "XL"][i]}
          </Button>
        ))}
      </FieldSet>
      <FieldSet className="flex-row flex flex-wrap items-center gap-1.5">
        <FieldLegend className="mb-1 text-ink-2">Text align</FieldLegend>
        {(
          [
            ["left", "Align text left", AlignLeftIcon],
            ["center", "Align text center", AlignCenterIcon],
            ["right", "Align text right", AlignRightIcon],
          ] as const
        ).map(([alignValue, label, Icon]) => (
          <Button
            key={alignValue}
            size="icon-sm"
            variant={activeAlign === alignValue ? "secondary" : "ghost"}
            aria-label={label}
            aria-pressed={activeAlign === alignValue}
            onClick={() => restyle({ align: alignValue })}
          >
            <Icon aria-hidden />
          </Button>
        ))}
      </FieldSet>
      <Label className="flex items-center gap-2 text-ink">
        <Checkbox
          checked={single?.sketch ?? style.sketch}
          onCheckedChange={(checked) => restyle({ sketch: checked === true })}
        />
        Hand-drawn look
      </Label>
      {single && (single.type === "rect" || single.type === "frame") ? (
        <Label className="flex items-center gap-2 text-ink">
          <Checkbox
            checked={Boolean(single.rounded)}
            onCheckedChange={(checked) =>
              restyle({ rounded: checked === true })
            }
          />
          Rounded corners
        </Label>
      ) : null}
      {linearSingle ? (
        <Label className="flex items-center gap-2 text-ink">
          <Checkbox
            checked={Boolean(linearSingle.elbow)}
            onCheckedChange={(checked) => onElbowToggle(checked === true)}
          />
          Elbow connector
        </Label>
      ) : null}
      {single?.type === "sticky" ? (
        <FieldSet className="flex-row flex flex-wrap gap-1.5">
          <FieldLegend className="mb-1 text-ink-2">Note colour</FieldLegend>
          {stickyColors.map((colour) => {
            const active =
              (single.fill && single.fill !== "none"
                ? single.fill
                : boardTheme.stickies[0]) === colour;
            return (
              <Button
                variant="custom"
                key={colour}
                type="button"
                aria-label={`Note ${colour}`}
                aria-pressed={active}
                onClick={() => restyle({ fill: colour })}
                className={`size-6 rounded-md border-2 ${active ? "border-ink" : "border-hairline"}`}
                style={{ background: colour }}
              />
            );
          })}
        </FieldSet>
      ) : null}
      <Label className="flex flex-col items-stretch gap-1 text-ink-2">
        {mixedOpacity ? "Opacity (mixed)" : `Opacity ${opacityPct}%`}
        <Input
          appearance="native"
          type="range"
          min={10}
          max={100}
          step={10}
          value={opacityPct}
          onChange={(event) =>
            restyle({ opacity: Number(event.target.value) / 100 })
          }
          aria-label="Opacity"
        />
      </Label>
    </>
  );
}
