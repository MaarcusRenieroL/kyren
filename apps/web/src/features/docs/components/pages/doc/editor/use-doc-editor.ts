import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { useRouter } from "next/navigation";
import { useEditor, type Editor } from "@tiptap/react";
import { useTrpcClient } from "@kyren/api/react";
import { toastError, toastSuccess } from "@kyren/ui/index";
import { paths } from "~/src/lib/paths";
import {
  useAnyPermission,
  useReachable,
} from "~/src/components/permissions/permission-provider";
import { usePageCrumb } from "~/src/components/shell/breadcrumb-context";
import { getDocOwner, getDocTitle, type DocDetail } from "../../../../lib/docs";
import type { MentionItem } from "../mention-popover";
import { escapeHtml, htmlToMarkdown, markdownToHtml } from "./doc-markdown";
import { slashCommands, type SlashAction } from "./doc-toolbar-constants";
import {
  createDocEditorExtensions,
  type UseDocEditorReturn,
} from "./doc-editor-types";

export type { UseDocEditorReturn };

export function useDocEditor({ slug }: { slug: string }): UseDocEditorReturn {
  const router = useRouter();
  const trpc = useTrpcClient();
  const [doc, setDoc] = useState<DocDetail | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [saveStatus, setSaveStatus] = useState<
    "saved" | "saving" | "error" | "conflict"
  >("saved");
  const [isLoading, setIsLoading] = useState(true);
  const [retryTick, setRetryTick] = useState(0);
  const contentSaveInFlight = useRef(false);
  const contentSavePromiseRef = useRef<Promise<void> | null>(null);
  const pendingContentSaveRef = useRef(false);
  const skipNextEditorUpdateRef = useRef(false);
  const latestUpdatedAtRef = useRef<Date | string | null>(null);
  if (doc) {
    latestUpdatedAtRef.current = doc.updatedAt;
  }

  const docRef = useRef<DocDetail | null>(doc);
  docRef.current = doc;
  const contentRef = useRef(content);
  contentRef.current = content;
  const titleRef = useRef(title);
  titleRef.current = title;

  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [prefillTaskName, setPrefillTaskName] = useState("");
  const [linksVersion, setLinksVersion] = useState(0);
  const canCreateTask = useReachable("tasks.create");
  const [isDeleting, setIsDeleting] = useState(false);
  const [showSlashMenu, setShowSlashMenu] = useState(false);
  const [slashIndex, setSlashIndex] = useState(0);
  const [showMentionMenu, setShowMentionMenu] = useState(false);
  const [menuPosition, setMenuPosition] = useState<
    { top: number; left: number } | undefined
  >(undefined);
  const editorContainerRef = useRef<HTMLDivElement | null>(null);
  const slashTriggerPosRef = useRef<number | null>(null);
  const mentionTriggerPosRef = useRef<number | null>(null);

  const loadedEditorDocIdRef = useRef<string | null>(null);

  const editorExtensions = useMemo(() => createDocEditorExtensions(), []);

  const editor = useEditor({
    extensions: editorExtensions,
    content: "",
    immediatelyRender: false,
    editable: false,
    editorProps: {
      attributes: {
        class: "docs-editor-content",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": "Doc body",
      },
    },
    onUpdate({ editor }) {
      if (skipNextEditorUpdateRef.current) {
        skipNextEditorUpdateRef.current = false;
        return;
      }
      setContent(htmlToMarkdown(editor.getHTML()));
    },
  });

  usePageCrumb(`/docs/${slug}`, doc ? getDocTitle(doc.title) : null);

  const docResource = {
    projectId: doc?.projectId ?? undefined,
    teamId: doc?.teamId ?? undefined,
    ownerUserId: doc?.createdByUserId ?? null,
  };
  const canEdit = useAnyPermission(
    ["docs.update_any", "docs.update_own"],
    docResource,
  );
  const canEditRef = useRef(canEdit);
  canEditRef.current = canEdit;
  const titleSavePromiseRef = useRef<Promise<void> | null>(null);
  const canTrash = useAnyPermission(
    ["docs.trash_any", "docs.trash_own"],
    docResource,
  );
  const canComment = useAnyPermission(["docs.comment"], docResource);

  const hasDoc = Boolean(doc);

  useEffect(() => {
    if (!editor) return;
    const editable = hasDoc && canEdit;
    editor.setEditable(editable, false);
    editor.view.dom.setAttribute("aria-readonly", String(!editable));
  }, [editor, canEdit, hasDoc]);

  useEffect(() => {
    let isMounted = true;
    async function fetchDoc() {
      try {
        const docData = await trpc.docs.getBySlug.query({ slug });
        if (isMounted) {
          setDoc(docData);
          setTitle(getDocTitle(docData.title));
          setContent(docData.content);
        }
      } catch (error) {
        toastError(error, "Failed to load doc");
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }
    void fetchDoc();
    return () => {
      isMounted = false;
    };
  }, [slug, trpc]);

  useEffect(() => {
    if (!editor || !doc) return;
    if (loadedEditorDocIdRef.current === doc.id) return;
    editor.commands.setContent(markdownToHtml(doc.content), {
      emitUpdate: false,
    });
    loadedEditorDocIdRef.current = doc.id;
  }, [doc, editor]);

  useEffect(() => {
    if (!doc || !canEdit || content === doc.content) return;
    setSaveStatus("saving");

    const timeout = window.setTimeout(() => {
      if (contentSaveInFlight.current) {
        pendingContentSaveRef.current = true;
        return;
      }

      contentSaveInFlight.current = true;
      const runSave = (async () => {
        try {
          if (titleSavePromiseRef.current) {
            await titleSavePromiseRef.current;
          }
          const expected =
            latestUpdatedAtRef.current instanceof Date
              ? latestUpdatedAtRef.current
              : latestUpdatedAtRef.current
                ? new Date(latestUpdatedAtRef.current)
                : doc.updatedAt;
          const updatedDoc = await trpc.docs.updateDocContent.mutate({
            id: doc.id,
            content,
            expectedUpdatedAt: expected,
          });

          latestUpdatedAtRef.current = updatedDoc.updatedAt;
          setDoc((currentDoc) =>
            currentDoc
              ? {
                  ...currentDoc,
                  content: updatedDoc.content,
                  updatedAt: updatedDoc.updatedAt,
                }
              : currentDoc,
          );
          if (
            contentRef.current === updatedDoc.content &&
            !pendingContentSaveRef.current
          ) {
            setSaveStatus("saved");
          }
        } catch (error) {
          toastError(error, "Failed to save doc content");
          const code = (error as { data?: { code?: string } }).data?.code;
          setSaveStatus(code === "CONFLICT" ? "conflict" : "error");
        } finally {
          contentSaveInFlight.current = false;
          contentSavePromiseRef.current = null;
          if (pendingContentSaveRef.current) {
            pendingContentSaveRef.current = false;
            setRetryTick((tick) => tick + 1);
          }
        }
      })();

      contentSavePromiseRef.current = runSave;
    }, 700);

    return () => window.clearTimeout(timeout);
  }, [canEdit, content, doc, trpc, retryTick]);

  const isTitleDirty = Boolean(
    doc &&
    (title.trim() || "Untitled") !== doc.title &&
    title.trim() !== doc.title,
  );
  const isDirty = Boolean(
    canEdit &&
    doc &&
    (content !== doc.content || isTitleDirty || saveStatus === "saving"),
  );

  useEffect(() => {
    if (!canEdit || saveStatus !== "error") return;
    const retry = window.setTimeout(
      () => setRetryTick((tick) => tick + 1),
      5000,
    );
    return () => window.clearTimeout(retry);
  }, [canEdit, saveStatus]);

  useEffect(() => {
    if (!canEdit || retryTick === 0 || !isTitleDirty) return;
    void saveTitle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retryTick]);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  useEffect(() => {
    return () => {
      const currentDoc = docRef.current;
      if (!currentDoc || !canEditRef.current) return;

      const contentDirty = contentRef.current !== currentDoc.content;
      const trimmedTitle = titleRef.current.trim();
      const titleDirty = trimmedTitle !== currentDoc.title;

      if (!contentDirty && !titleDirty) return;

      void (async () => {
        try {
          if (contentSavePromiseRef.current) {
            await contentSavePromiseRef.current.catch(() => {});
          }
          if (titleSavePromiseRef.current) {
            await titleSavePromiseRef.current.catch(() => {});
          }

          let expected =
            latestUpdatedAtRef.current instanceof Date
              ? latestUpdatedAtRef.current
              : latestUpdatedAtRef.current
                ? new Date(latestUpdatedAtRef.current)
                : currentDoc.updatedAt;

          if (contentDirty) {
            const savedContent = await trpc.docs.updateDocContent.mutate({
              id: currentDoc.id,
              content: contentRef.current,
              expectedUpdatedAt: expected,
            });
            expected = savedContent.updatedAt;
          }

          if (titleDirty) {
            await trpc.docs.updateDocTitle.mutate({
              id: currentDoc.id,
              title: trimmedTitle || "Untitled",
              expectedUpdatedAt: expected,
            });
          }
        } catch {
          // Unmount best-effort flush
        }
      })();
    };
  }, [trpc]);

  async function saveTitle() {
    if (!doc || !canEdit || title.trim() === doc.title) return;
    const run = (async () => {
      try {
        setSaveStatus("saving");
        if (contentSavePromiseRef.current) {
          await contentSavePromiseRef.current;
        }
        const expected =
          latestUpdatedAtRef.current instanceof Date
            ? latestUpdatedAtRef.current
            : latestUpdatedAtRef.current
              ? new Date(latestUpdatedAtRef.current)
              : doc.updatedAt;
        const updatedDoc = await trpc.docs.updateDocTitle.mutate({
          id: doc.id,
          title: title.trim() || "Untitled",
          expectedUpdatedAt: expected,
        });
        latestUpdatedAtRef.current = updatedDoc.updatedAt;
        setDoc((currentDoc) =>
          currentDoc
            ? {
                ...currentDoc,
                title: updatedDoc.title,
                updatedAt: updatedDoc.updatedAt,
              }
            : currentDoc,
        );
        if (contentRef.current === docRef.current?.content) {
          setSaveStatus("saved");
        }
      } catch (error) {
        toastError(error, "Failed to save doc title");
        const code = (error as { data?: { code?: string } }).data?.code;
        setSaveStatus(code === "CONFLICT" ? "conflict" : "error");
      } finally {
        titleSavePromiseRef.current = null;
      }
    })();
    titleSavePromiseRef.current = run;
    await run;
  }

  async function deleteDoc() {
    if (!doc || isDeleting) return;
    try {
      setIsDeleting(true);
      await trpc.docs.delete.mutate({ id: doc.id });
      toastSuccess("Doc moved to trash");
      router.push(paths.docs());
    } catch (error) {
      toastError(error, "Failed to delete doc");
      setIsDeleting(false);
    }
  }

  function computeMenuPosition(currentEditor: Editor, pos: number) {
    const container = editorContainerRef.current;
    if (!container) return undefined;
    try {
      const coords = currentEditor.view.coordsAtPos(pos);
      const rect = container.getBoundingClientRect();
      return {
        top: Math.max(0, coords.bottom - rect.top + 6),
        left: Math.max(
          0,
          Math.min(coords.left - rect.left, Math.max(0, rect.width - 320)),
        ),
      };
    } catch {
      return undefined;
    }
  }

  function removeTypedSlash(currentEditor: Editor) {
    const savedPos = slashTriggerPosRef.current;
    slashTriggerPosRef.current = null;
    if (savedPos !== null) {
      const docSize = currentEditor.state.doc.content.size;
      if (savedPos >= 0 && savedPos + 1 <= docSize) {
        const char = currentEditor.state.doc.textBetween(
          savedPos,
          savedPos + 1,
        );
        if (char === "/") {
          currentEditor
            .chain()
            .focus()
            .deleteRange({ from: savedPos, to: savedPos + 1 })
            .run();
          return;
        }
      }
    }
    const position = currentEditor.state.selection.from;
    const previousChar = currentEditor.state.doc.textBetween(
      Math.max(0, position - 1),
      position,
    );
    if (previousChar === "/") {
      currentEditor
        .chain()
        .focus()
        .deleteRange({ from: position - 1, to: position })
        .run();
    }
  }

  function runEditorAction(action: SlashAction, removeSlash = false) {
    if (!editor || !canEdit) return;
    if (removeSlash) removeTypedSlash(editor);
    const chain = editor.chain().focus();

    if (action === "heading-1") chain.toggleHeading({ level: 1 }).run();
    else if (action === "heading-2") chain.toggleHeading({ level: 2 }).run();
    else if (action === "heading-3") chain.toggleHeading({ level: 3 }).run();
    else if (action === "bullet-list") chain.toggleBulletList().run();
    else if (action === "task-list") chain.toggleTaskList().run();
    else if (action === "quote") chain.toggleBlockquote().run();
    else if (action === "code-block") chain.toggleCodeBlock().run();
    else if (action === "inline-code") chain.toggleCode().run();
    else if (action === "table")
      chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
    else if (action === "mention") {
      mentionTriggerPosRef.current = null;
      setMenuPosition(computeMenuPosition(editor, editor.state.selection.from));
      setShowMentionMenu(true);
    }

    setShowSlashMenu(false);
    setSlashIndex(0);
  }

  function setHeading(level: 1 | 2 | 3 | 4 | 5 | 6) {
    if (!canEdit) return;
    editor?.chain().focus().toggleHeading({ level }).run();
  }

  function removeTypedAt(currentEditor: Editor) {
    const savedPos = mentionTriggerPosRef.current;
    mentionTriggerPosRef.current = null;
    if (savedPos === null) return;
    const docSize = currentEditor.state.doc.content.size;
    if (savedPos >= 0 && savedPos + 1 <= docSize) {
      const char = currentEditor.state.doc.textBetween(savedPos, savedPos + 1);
      if (char === "@") {
        currentEditor
          .chain()
          .focus()
          .deleteRange({ from: savedPos, to: savedPos + 1 })
          .run();
      }
    }
  }

  function handleSelectMention(item: MentionItem) {
    if (!editor || !canEdit) return;
    removeTypedAt(editor);
    editor
      .chain()
      .focus()
      .insertContent(
        `<a href="${escapeHtml(item.link)}" class="mention-link">@${escapeHtml(item.title)}</a> `,
      )
      .run();
    setShowMentionMenu(false);
  }

  function handleEditorKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      setShowSlashMenu(false);
      setShowMentionMenu(false);
      slashTriggerPosRef.current = null;
      mentionTriggerPosRef.current = null;
      return;
    }

    if (!canEdit || !editor) return;

    if (showSlashMenu) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setSlashIndex((prev) => (prev + 1) % slashCommands.length);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setSlashIndex(
          (prev) => (prev - 1 + slashCommands.length) % slashCommands.length,
        );
        return;
      }
      if (event.key === "Enter") {
        const command = slashCommands[slashIndex];
        if (command) {
          event.preventDefault();
          runEditorAction(command.action, true);
          return;
        }
      }
    }

    if (event.key === "/" || event.key === "@") {
      const pos = editor.state.selection.from;
      const prevChar =
        pos > 0 ? editor.state.doc.textBetween(Math.max(0, pos - 1), pos) : "";
      const isTriggerBoundary = prevChar === "" || /\s/.test(prevChar);
      const insideSpecialContext =
        editor.isActive("link") || editor.isActive("codeBlock");

      if (!isTriggerBoundary || insideSpecialContext) {
        return;
      }

      setMenuPosition(computeMenuPosition(editor, pos));
      if (event.key === "/") {
        slashTriggerPosRef.current = pos;
        setSlashIndex(0);
        setShowSlashMenu(true);
        setShowMentionMenu(false);
      } else {
        mentionTriggerPosRef.current = pos;
        setShowMentionMenu(true);
        setShowSlashMenu(false);
      }
    }
  }

  function restoreContent(restoredContent: string, updatedAt: Date) {
    latestUpdatedAtRef.current = updatedAt;
    pendingContentSaveRef.current = false;
    setDoc((currentDoc) =>
      currentDoc
        ? { ...currentDoc, content: restoredContent, updatedAt }
        : currentDoc,
    );
    setContent(restoredContent);
    setSaveStatus("saved");
    if (editor) {
      editor.commands.setContent(markdownToHtml(restoredContent), {
        emitUpdate: false,
      });
    }
  }

  const handleCompileSelectionToTask = (prefill?: string) => {
    if (typeof prefill === "string" && prefill.trim().length > 0) {
      setPrefillTaskName(prefill.trim());
      setCreateTaskOpen(true);
      return;
    }
    if (editor) {
      const selected = editor.state.doc
        .textBetween(
          editor.state.selection.from,
          editor.state.selection.to,
          " ",
        )
        .trim();
      setPrefillTaskName(selected || "");
    } else {
      setPrefillTaskName("");
    }
    setCreateTaskOpen(true);
  };

  function openMentionMenu() {
    if (!editor || !canEdit) return;
    mentionTriggerPosRef.current = null;
    setMenuPosition(computeMenuPosition(editor, editor.state.selection.from));
    setShowMentionMenu(true);
    setShowSlashMenu(false);
  }

  function closeMentionMenu() {
    mentionTriggerPosRef.current = null;
    setShowMentionMenu(false);
  }

  const owner = doc ? getDocOwner(doc) : "";

  return {
    doc,
    setDoc,
    title,
    setTitle,
    content,
    setContent,
    saveStatus,
    isLoading,
    canEdit,
    canTrash,
    canComment,
    canCreateTask,
    isDeleting,
    editor,
    saveTitle,
    deleteDoc,
    runEditorAction,
    setHeading,
    handleSelectMention,
    handleEditorKeyDown,
    handleCompileSelectionToTask,
    showSlashMenu,
    setShowSlashMenu,
    slashIndex,
    setSlashIndex,
    showMentionMenu,
    setShowMentionMenu,
    openMentionMenu,
    closeMentionMenu,
    menuPosition,
    editorContainerRef,
    restoreContent,
    createTaskOpen,
    setCreateTaskOpen,
    prefillTaskName,
    setPrefillTaskName,
    linksVersion,
    setLinksVersion,
    owner,
  };
}
