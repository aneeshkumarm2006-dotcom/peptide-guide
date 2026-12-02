"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import {
  useFieldArray,
  type ArrayPath,
  type Control,
  type FieldValues,
  type UseFormRegister,
} from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export interface ArrayItemHeaderProps {
  index: number;
  total: number;
  label: string;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
}

/**
 * Compact add/remove/reorder header bar shared by structured array rows
 * (FAQs, dosing rows, side effects, interactions, price ranges, changeLog).
 */
export function ArrayItemHeader({
  index,
  total,
  label,
  onMoveUp,
  onMoveDown,
  onRemove,
}: ArrayItemHeaderProps) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-border-subtle pb-2 mb-3">
      <span className="font-mono text-[11.5px] font-medium uppercase tracking-[0.08em] text-eyebrow">
        {label} #{index + 1}
      </span>
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          shape="compact"
          size="icon-sm"
          disabled={index === 0}
          onClick={onMoveUp}
          aria-label={`Move ${label} ${index + 1} up`}
          title="Move up"
          className="h-7 w-7"
        >
          <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          shape="compact"
          size="icon-sm"
          disabled={index === total - 1}
          onClick={onMoveDown}
          aria-label={`Move ${label} ${index + 1} down`}
          title="Move down"
          className="h-7 w-7"
        >
          <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          shape="compact"
          size="icon-sm"
          onClick={onRemove}
          aria-label={`Remove ${label} ${index + 1}`}
          title="Remove"
          className="h-7 w-7 text-destructive hover:bg-status-restricted-bg"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

export interface StringListEditorProps {
  values: string[];
  onChange: (nextValues: string[]) => void;
  placeholder?: string;
  addLabel?: string;
  itemLabel?: string;
}

/**
 * Controlled string-array editor with add, edit, reorder, and remove.
 */
export function StringListEditor({
  values,
  onChange,
  placeholder = "Add entry...",
  addLabel = "Add",
  itemLabel = "item",
}: StringListEditorProps) {
  const [draft, setDraft] = useState("");

  const addDraft = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    onChange([...values, trimmed]);
    setDraft("");
  };

  const updateAt = (index: number, next: string) => {
    const copy = [...values];
    copy[index] = next;
    onChange(copy);
  };

  const moveAt = (from: number, to: number) => {
    if (to < 0 || to >= values.length) return;
    const copy = [...values];
    const [moved] = copy.splice(from, 1);
    if (moved !== undefined) {
      copy.splice(to, 0, moved);
      onChange(copy);
    }
  };

  const removeAt = (index: number) => {
    onChange(values.filter((_, idx) => idx !== index));
  };

  return (
    <div className="space-y-2">
      {values.length > 0 ? (
        <div className="space-y-1.5">
          {values.map((item, index) => (
            <div key={index} className="flex items-center gap-1.5">
              <Input
                compact
                value={item}
                onChange={(e) => updateAt(index, e.target.value)}
                aria-label={`${itemLabel} ${index + 1}`}
              />
              <Button
                type="button"
                variant="ghost"
                shape="compact"
                size="icon-sm"
                disabled={index === 0}
                onClick={() => moveAt(index, index - 1)}
                aria-label={`Move ${itemLabel} ${index + 1} up`}
                className="h-8 w-8 shrink-0"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                shape="compact"
                size="icon-sm"
                disabled={index === values.length - 1}
                onClick={() => moveAt(index, index + 1)}
                aria-label={`Move ${itemLabel} ${index + 1} down`}
                className="h-8 w-8 shrink-0"
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                shape="compact"
                size="icon-sm"
                onClick={() => removeAt(index)}
                aria-label={`Remove ${itemLabel} ${index + 1}`}
                className="h-8 w-8 shrink-0 text-destructive hover:bg-status-restricted-bg"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          ))}
        </div>
      ) : null}

      <div className="flex items-center gap-2">
        <Input
          compact
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addDraft();
            }
          }}
          placeholder={placeholder}
        />
        <Button
          type="button"
          variant="light"
          shape="compact"
          size="compact"
          onClick={addDraft}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{addLabel}</span>
        </Button>
      </div>
    </div>
  );
}

/**
 * Reusable `useFieldArray` editor for `faqs: { question, answer }[]`.
 */
export function FaqArrayEditor<TValues extends FieldValues>({
  control,
  register,
  name,
}: {
  control: Control<TValues>;
  register: UseFormRegister<TValues>;
  name: ArrayPath<TValues>;
}) {
  const { fields, append, remove, move } = useFieldArray({ control, name });

  return (
    <div className="space-y-3">
      {fields.length > 0 ? (
        <div className="space-y-3">
          {fields.map((field, index) => (
            <div
              key={field.id}
              className="rounded-lg border border-border bg-paper/45 p-3.5"
            >
              <ArrayItemHeader
                index={index}
                total={fields.length}
                label="FAQ"
                onMoveUp={() => move(index, index - 1)}
                onMoveDown={() => move(index, index + 1)}
                onRemove={() => remove(index)}
              />
              <div className="space-y-2.5">
                <div className="space-y-1">
                  <label
                    htmlFor={`${name}-${field.id}-question`}
                    className="text-[12.5px] font-medium text-ink"
                  >
                    Question
                  </label>
                  <Input
                    id={`${name}-${field.id}-question`}
                    compact
                    placeholder="What question do readers ask?"
                    {...register(`${name}.${index}.question` as never)}
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor={`${name}-${field.id}-answer`}
                    className="text-[12.5px] font-medium text-ink"
                  >
                    Answer
                  </label>
                  <Textarea
                    id={`${name}-${field.id}-answer`}
                    rows={3}
                    placeholder="Direct, plain-English answer..."
                    {...register(`${name}.${index}.answer` as never)}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-dashed border-border bg-paper/40 px-3 py-2.5 text-[13px] text-eyebrow">
          No FAQs added yet.
        </p>
      )}

      <Button
        type="button"
        variant="light"
        shape="compact"
        size="compact"
        onClick={() => append({ question: "", answer: "" } as never)}
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Add FAQ</span>
      </Button>
    </div>
  );
}
