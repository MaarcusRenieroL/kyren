"use client";

import { Label } from "@kyren/ui/shadcn/label";
import { Checkbox } from "@kyren/ui/shadcn/checkbox";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@kyren/ui/shadcn/select";

import { typeWords, type DraftField, type FieldType } from "./intake-types";

type Props = {
  index: number;
  field: DraftField;
  canRemove: boolean;
  onUpdate: (index: number, patch: Partial<DraftField>) => void;
  onRemove: (index: number) => void;
};

export function IntakeFieldRow({
  index,
  field,
  canRemove,
  onUpdate,
  onRemove,
}: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <Input
        aria-label={`Question ${index + 1}`}
        className="w-56"
        maxLength={80}
        value={field.label}
        onChange={(e) => onUpdate(index, { label: e.target.value })}
      />
      <Select
        aria-label={`Question ${index + 1} type`}
        value={field.type}
        onValueChange={(value) => onUpdate(index, { type: value as FieldType })}
      >
        <SelectTrigger
          aria-label={`Question ${index + 1} type`}
          size="sm"
          className="w-32"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Object.entries(typeWords).map(([value, label]) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {field.type === "choice" ? (
        <Input
          aria-label={`Question ${index + 1} choices`}
          className="w-48"
          placeholder="Comma-separated"
          value={field.options}
          onChange={(e) => onUpdate(index, { options: e.target.value })}
        />
      ) : null}
      <Label className="flex items-center gap-1 text-ink-2">
        <Checkbox
          checked={field.required}
          onCheckedChange={(checked) =>
            onUpdate(index, { required: checked === true })
          }
        />
        Required
      </Label>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={!canRemove}
        onClick={() => onRemove(index)}
      >
        Remove
      </Button>
    </div>
  );
}
