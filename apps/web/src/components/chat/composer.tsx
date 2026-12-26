"use client";

import { useEffect, useId, useRef } from "react";
import { Textarea } from "@kyren/ui/shadcn/textarea";
import { cn } from "@kyren/ui/lib/utils";
import { ComposerAttachments } from "./composer/composer-attachments";
import { ComposerAutocomplete } from "./composer/composer-autocomplete";
import { ComposerToolbar } from "./composer/composer-toolbar";
import { useComposer } from "./composer/use-composer";
import type { Draft, Person, SlashCommand } from "./composer/composer-types";

export type { Draft, Person, SlashCommand };

export interface ComposerProps {
  placeholder: string;
  people: Person[];
  canAttach?: boolean;
  disabled?: boolean;
  disabledNote?: string;
  offline?: boolean;
  onSend: (draft: Draft) => Promise<void> | void;
  autoFocus?: boolean;
  compact?: boolean;
  onTyped?: () => void;
  commands?: SlashCommand[];
  /** Saves what is typed here, per conversation or thread. */
  draftScope?: { channelId: string; key: string };
  onSchedule?: (draft: Draft, at: Date) => Promise<void> | void;
  onManageEmoji?: () => void;
}

/** The message box: formatting, @mentions, #links, emoji, commands, files. */
export function Composer({
  placeholder,
  people,
  canAttach = true,
  disabled = false,
  disabledNote,
  offline = false,
  onSend,
  autoFocus = false,
  compact = false,
  onTyped,
  commands = [],
  draftScope,
  onSchedule,
  onManageEmoji,
}: ComposerProps) {
  const listboxId = useId();
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (blurTimer.current) clearTimeout(blurTimer.current);
    };
  }, []);
  const dragCounter = useRef(0);
  const {
    text,
    setText,
    pending,
    trigger,
    setTrigger,
    options,
    index,
    setIndex,
    dragging,
    setDragging,
    later,
    setLater,
    slashQuery,
    empty,
    reading,
    areaRef,
    customList,
    addFiles,
    removeFile,
    insert,
    pick,
    send,
    sendLater,
    onKeyDown,
    onPaste,
    onDrop,
    detectTrigger,
  } = useComposer({
    people,
    commands,
    draftScope,
    disabled,
    canAttach,
    autoFocus,
    compact,
    onSend,
    onSchedule,
    onTyped,
  });

  if (disabled && disabledNote) {
    return (
      <div className="rounded-lg border border-dashed border-hairline-strong px-4 py-3 text-center text-sm text-ink-2">
        {disabledNote}
      </div>
    );
  }

  const showPopup = options.length > 0 && (trigger || slashQuery !== undefined);

  return (
    <div
      onDragEnter={(event) => {
        if (canAttach) {
          event.preventDefault();
          dragCounter.current += 1;
          setDragging(true);
        }
      }}
      onDragOver={(event) => {
        if (canAttach) {
          event.preventDefault();
        }
      }}
      onDragLeave={() => {
        if (!canAttach) return;
        dragCounter.current = Math.max(0, dragCounter.current - 1);
        if (dragCounter.current === 0) setDragging(false);
      }}
      onDrop={(event) => {
        dragCounter.current = 0;
        onDrop(event);
      }}
      className={cn(
        "relative rounded-xl border bg-surface transition-colors focus-within:border-signal focus-within:ring-4 focus-within:ring-ring/20",
        dragging ? "border-signal bg-signal-subtle" : "border-hairline",
      )}
    >
      <ComposerAutocomplete
        listboxId={listboxId}
        options={options}
        index={index}
        trigger={trigger}
        slashQuery={slashQuery}
        onSelect={pick}
        onHover={setIndex}
      />

      <ComposerAttachments pending={pending} onRemove={removeFile} />

      <Textarea
        ref={areaRef}
        value={text}
        rows={1}
        role="combobox"
        aria-expanded={Boolean(showPopup)}
        aria-controls={showPopup ? listboxId : undefined}
        aria-activedescendant={
          showPopup ? `${listboxId}-option-${index}` : undefined
        }
        aria-autocomplete="list"
        placeholder={
          offline ? `${placeholder} · sends when you reconnect` : placeholder
        }
        aria-label={placeholder}
        onChange={(event) => {
          setText(event.target.value);
          detectTrigger(event.target.value, event.target.selectionStart);
          onTyped?.();
        }}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        onFocus={() => {
          if (blurTimer.current) {
            clearTimeout(blurTimer.current);
            blurTimer.current = null;
          }
        }}
        onBlur={() => {
          if (blurTimer.current) clearTimeout(blurTimer.current);
          blurTimer.current = setTimeout(() => {
            blurTimer.current = null;
            if (document.activeElement !== areaRef.current) {
              setTrigger(null);
            }
          }, 120);
        }}
        className="block min-h-0 max-h-56 w-full resize-none border-0 bg-transparent px-4 pt-3.5 pb-1 text-[15px] leading-6 shadow-none outline-none placeholder:text-ink-3 focus-visible:ring-0"
      />

      <ComposerToolbar
        canAttach={canAttach}
        compact={compact}
        empty={empty}
        reading={reading}
        text={text}
        later={later}
        setLater={setLater}
        customList={customList}
        onManageEmoji={onManageEmoji}
        onAttachFiles={addFiles}
        onInsert={insert}
        onSend={() => void send()}
        onSendLater={onSchedule ? (at) => void sendLater(at) : undefined}
        areaRef={areaRef}
      />
    </div>
  );
}
