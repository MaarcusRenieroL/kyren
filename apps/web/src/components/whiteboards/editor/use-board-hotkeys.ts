import { useEffect, useRef, type RefObject } from "react";
import { holdsLabel, touch, type El } from "../canvas/model";
import { rerouteAround } from "../canvas/geometry";
import { tools, type Tool } from "./editor-types";

export function useBoardHotkeys({
  ready,
  canEdit,
  presenting,
  frames,
  present,
  setHelpOpen,
  setShowMap,
  space,
  zoomBy,
  fit,
  undo,
  redo,
  shown,
  selected,
  setSelected,
  selection,
  copy,
  removeSelected,
  paste,
  group,
  lock,
  restack,
  setTool,
  setEditing,
  replace,
  commit,
  latest,
  addImage,
}: {
  ready: boolean;
  canEdit: boolean;
  presenting: number | null;
  frames: El[];
  present: (index: number | null) => void;
  setHelpOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setShowMap: React.Dispatch<React.SetStateAction<boolean>>;
  space: RefObject<boolean>;
  zoomBy: (factor: number) => void;
  fit: () => void;
  undo: () => void;
  redo: () => void;
  shown: El[];
  selected: string[];
  setSelected: (ids: string[]) => void;
  selection: El[];
  copy: () => void;
  removeSelected: () => void;
  paste: (offset?: number) => boolean;
  group: (on: boolean) => void;
  lock: (on: boolean) => void;
  restack: (front: boolean) => void;
  setTool: (tool: Tool) => void;
  setEditing: (editing: { id: string; text: string } | null) => void;
  replace: (els: El[], record?: boolean) => void;
  commit: (els: El[], record?: boolean) => void;
  latest: RefObject<El[]>;
  addImage: (file: File) => Promise<void>;
}) {
  const nudgeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (nudgeTimer.current) {
        clearTimeout(nudgeTimer.current);
        nudgeTimer.current = null;
      }
    };
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!ready) return;
      const target = event.target as HTMLElement;
      if (
        target.closest(
          "textarea, input, select, [contenteditable], [role=dialog], [role=alertdialog]",
        )
      ) {
        return;
      }

      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();

      if (presenting !== null) {
        if (
          key === "arrowright" ||
          key === "arrowdown" ||
          key === "pagedown" ||
          key === " "
        ) {
          event.preventDefault();
          present(
            frames.length > 0
              ? Math.min(frames.length - 1, presenting + 1)
              : null,
          );
        } else if (
          key === "arrowleft" ||
          key === "arrowup" ||
          key === "pageup"
        ) {
          event.preventDefault();
          present(frames.length > 0 ? Math.max(0, presenting - 1) : null);
        } else if (key === "escape") {
          event.preventDefault();
          present(null);
        }
        return;
      }

      if (event.key === "?") {
        setHelpOpen((open) => !open);
        return;
      }

      if (key === "m" && !mod) {
        setShowMap((s) => !s);
        return;
      }

      if (key === " " && !space.current) {
        space.current = true;
        return;
      }

      if (mod && (key === "=" || key === "+")) {
        event.preventDefault();
        zoomBy(1.2);
        return;
      }

      if (mod && key === "-") {
        event.preventDefault();
        zoomBy(1 / 1.2);
        return;
      }

      if (
        event.shiftKey &&
        !mod &&
        (key === "1" || key === "!" || event.code === "Digit1")
      ) {
        event.preventDefault();
        fit();
        return;
      }

      if (!canEdit) return;

      if (mod && key === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if (mod && key === "y") {
        event.preventDefault();
        redo();
      } else if (mod && key === "a") {
        event.preventDefault();
        setSelected(shown.map((el) => el.id));
      } else if (mod && key === "c") {
        event.preventDefault();
        copy();
      } else if (mod && key === "x") {
        event.preventDefault();
        copy();
        removeSelected();
      } else if (mod && key === "v") {
        if (paste()) event.preventDefault();
      } else if (mod && key === "d") {
        event.preventDefault();
        copy();
        paste(20);
      } else if (mod && key === "g") {
        event.preventDefault();
        group(!event.shiftKey);
      } else if (mod && event.shiftKey && key === "l") {
        event.preventDefault();
        lock(!selection.every((el) => el.locked));
      } else if (key === "]") {
        restack(true);
      } else if (key === "[") {
        restack(false);
      } else if (key === "delete" || key === "backspace") {
        event.preventDefault();
        removeSelected();
      } else if (key === "escape") {
        setSelected([]);
        setTool("select");
      } else if (
        key === "enter" &&
        selection.length === 1 &&
        !selection[0]!.locked &&
        holdsLabel(selection[0]!)
      ) {
        event.preventDefault();
        setEditing({ id: selection[0]!.id, text: selection[0]!.text ?? "" });
      } else if (key.startsWith("arrow") && selection.length) {
        event.preventDefault();
        const unlocked = selection.filter((el) => !el.locked);
        if (!unlocked.length) return;

        const step = event.shiftKey ? 10 : 1;
        const dx =
          key === "arrowleft" ? -step : key === "arrowright" ? step : 0;
        const dy = key === "arrowup" ? -step : key === "arrowdown" ? step : 0;

        const record = nudgeTimer.current === null;
        if (nudgeTimer.current) clearTimeout(nudgeTimer.current);
        nudgeTimer.current = setTimeout(() => {
          nudgeTimer.current = null;
        }, 400);

        replace(
          unlocked.map((el) => touch(el, { x: el.x + dx, y: el.y + dy })),
          record,
        );
        commit(
          rerouteAround(latest.current, new Set(unlocked.map((el) => el.id))),
          false,
        );
      } else if (!mod && !event.altKey) {
        const pick = tools.find((one) => one.key === key);
        if (pick) setTool(pick.id);
      }
    }

    function onKeyUp(event: KeyboardEvent) {
      if (!ready) return;
      if (event.key === " ") space.current = false;
    }

    function onBlur() {
      space.current = false;
    }

    function onPaste(event: ClipboardEvent) {
      if (
        !ready ||
        !canEdit ||
        (event.target as HTMLElement).closest(
          "textarea, input, select, [contenteditable], [role=dialog], [role=alertdialog]",
        )
      ) {
        return;
      }
      const image = Array.from(event.clipboardData?.files ?? []).find((file) =>
        file.type.startsWith("image/"),
      );
      if (image) {
        event.preventDefault();
        void addImage(image);
      }
    }

    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    window.addEventListener("paste", onPaste);

    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("paste", onPaste);
    };
  }, [
    ready,
    canEdit,
    presenting,
    frames,
    present,
    setHelpOpen,
    setShowMap,
    space,
    zoomBy,
    fit,
    undo,
    redo,
    shown,
    selected,
    setSelected,
    selection,
    copy,
    removeSelected,
    paste,
    group,
    lock,
    restack,
    setTool,
    setEditing,
    replace,
    commit,
    latest,
    addImage,
  ]);
}
