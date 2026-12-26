"use client";

import { useState, useEffect, useRef } from "react";
import { EditorContent } from "@tiptap/react";
import { FileTextIcon, PlusIcon } from "lucide-react";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import { cn } from "@kyren/ui/lib/utils";
import { CreateTaskModal } from "~/src/features/tasks/components/create-task-modal";
import { ActivityFeed } from "~/src/components/workspace/activity/activity-feed";
import { ActorAvatar } from "~/src/components/actor-avatar";
import { formatDocDate, getDocProject } from "../../../lib/docs";
import { MentionPopover } from "./mention-popover";
import { VersionHistoryPanel } from "./version-history-panel";
import { docsEditorClassName } from "./editor/doc-markdown";
import { DocToolbar, slashCommands } from "./editor/doc-toolbar";
import { DocHeader } from "./editor/doc-header";
import { DocSidebar } from "./editor/doc-sidebar";
import { useDocEditor } from "./editor/use-doc-editor";

export function NotionEditorPage({ slug }: { slug: string }) {
  const [splitCanvas, setSplitCanvas] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentCount, setCommentCount] = useState<number | null>(null);

  useEffect(() => {
    setCommentsOpen(window.matchMedia("(min-width: 1280px)").matches);
  }, []);

  const d = useDocEditor({ slug });
  const { showSlashMenu, setShowSlashMenu } = d;
  const slashMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showSlashMenu) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        slashMenuRef.current &&
        !slashMenuRef.current.contains(event.target as Node)
      ) {
        setShowSlashMenu(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [showSlashMenu, setShowSlashMenu]);

  if (d.isLoading) {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] border-t">
        <div className="min-w-0 flex-1 bg-background">
          <h1 className="sr-only">Loading document</h1>
          <div className="mx-auto max-w-4xl px-6 py-8">
            <div className="mb-8 h-6 w-72 animate-pulse rounded-md bg-muted" />
            <div className="h-12 w-full max-w-2xl animate-pulse rounded-md bg-muted" />
            <div className="mt-10 h-80 animate-pulse rounded-md bg-muted" />
          </div>
        </div>
      </div>
    );
  }

  if (!d.doc) {
    return (
      <div className="flex min-h-[calc(100vh-3.5rem)] items-center justify-center border-t px-6">
        <div className="max-w-md text-center">
          <FileTextIcon className="mx-auto mb-4 size-10 text-muted-foreground" />
          <h1 className="text-xl font-semibold">Doc not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This doc may have been deleted or moved to another workspace.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-3.5rem)] border-t border-hairline bg-canvas">
      <DocHeader
        doc={d.doc}
        title={d.title}
        saveStatus={d.saveStatus}
        splitCanvas={splitCanvas}
        setSplitCanvas={setSplitCanvas}
        historyOpen={historyOpen}
        setHistoryOpen={setHistoryOpen}
        commentsOpen={commentsOpen}
        setCommentsOpen={setCommentsOpen}
        commentCount={commentCount}
        shareOpen={shareOpen}
        setShareOpen={setShareOpen}
        canCreateTask={d.canCreateTask}
        handleCompileSelectionToTask={() => d.handleCompileSelectionToTask()}
        canTrash={d.canTrash}
        isDeleting={d.isDeleting}
        deleteDoc={d.deleteDoc}
      />

      <div
        className={cn(
          "grid min-h-[calc(100vh-7rem)]",
          splitCanvas
            ? "grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(380px,1fr)] xl:grid-cols-[minmax(0,1.3fr)_minmax(420px,1fr)]"
            : "xl:grid-cols-[minmax(0,1fr)_22rem]",
        )}
      >
        <div
          className={cn(
            "min-w-0 bg-canvas",
            splitCanvas && "border-r border-hairline",
          )}
        >
          <div
            className={cn(
              "mx-auto w-full px-5 py-8 sm:px-8 lg:py-12",
              splitCanvas ? "max-w-3xl" : "max-w-[720px]",
            )}
          >
            <div>
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <span className="inline-flex h-[26px] items-center gap-1.5 rounded-sm border border-hairline pr-2 pl-1 text-xs text-ink-2">
                  <span className="flex size-4 items-center justify-center rounded-[5px] bg-tint-projects font-mono text-[8px] text-ink">
                    {getDocProject(d.doc).charAt(0).toUpperCase()}
                  </span>
                  {getDocProject(d.doc)}
                </span>
                <span className="inline-flex h-[26px] items-center gap-1.5 rounded-sm border border-hairline pr-2 pl-1 text-xs text-ink-2">
                  <ActorAvatar name={d.owner} size={18} />
                  {d.owner}
                </span>
                <span className="inline-flex h-[26px] items-center rounded-sm border border-hairline px-2 font-mono text-xs text-ink-3">
                  Edited {formatDocDate(d.doc.updatedAt)}
                </span>
              </div>

              <h1 className="sr-only">{d.title || "Untitled"}</h1>
              <Input
                value={d.title}
                onChange={(event) => d.setTitle(event.target.value)}
                onBlur={d.saveTitle}
                readOnly={!d.canEdit}
                placeholder="Untitled"
                aria-label="Doc title"
                className="!h-auto border-none bg-transparent px-0 py-0 font-display !text-[2.25rem] !leading-10 shadow-none outline-none focus-visible:ring-0 sm:!text-[2.5rem] sm:!leading-[44px]"
              />
            </div>

            <div className="mt-9">
              <DocToolbar
                editor={d.editor}
                canEdit={d.canEdit}
                onAction={(action) => d.runEditorAction(action)}
                onHeading={d.setHeading}
                onConvertToTask={
                  d.canCreateTask
                    ? () => d.handleCompileSelectionToTask()
                    : undefined
                }
                onMention={() => d.openMentionMenu()}
              />

              <div ref={d.editorContainerRef} className="relative group">
                {d.canEdit ? (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="absolute top-1 -left-10 hidden opacity-0 group-hover:opacity-100 lg:inline-flex"
                    onClick={() => {
                      d.setSlashIndex(0);
                      d.setShowSlashMenu((isOpen) => !isOpen);
                    }}
                  >
                    <PlusIcon className="size-4" />
                    <span className="sr-only">Insert block</span>
                  </Button>
                ) : null}

                {d.editor ? (
                  <EditorContent
                    editor={d.editor}
                    onKeyDown={d.handleEditorKeyDown}
                    className={docsEditorClassName}
                  />
                ) : (
                  <div className="min-h-[620px] animate-pulse rounded-lg bg-muted/40" />
                )}

                {d.showMentionMenu && d.canEdit && (
                  <MentionPopover
                    isOpen={d.showMentionMenu}
                    onClose={d.closeMentionMenu}
                    onSelect={d.handleSelectMention}
                    position={d.menuPosition}
                  />
                )}

                {d.showSlashMenu && d.canEdit && (
                  <div
                    ref={slashMenuRef}
                    role="menu"
                    aria-label="Insert block"
                    style={
                      d.menuPosition
                        ? { top: d.menuPosition.top, left: d.menuPosition.left }
                        : undefined
                    }
                    onKeyDown={(event) => {
                      if (event.key === "Escape") {
                        event.preventDefault();
                        d.setShowSlashMenu(false);
                        d.editor?.commands.focus();
                      } else if (event.key === "ArrowDown") {
                        event.preventDefault();
                        d.setSlashIndex(
                          (prev) => (prev + 1) % slashCommands.length,
                        );
                      } else if (event.key === "ArrowUp") {
                        event.preventDefault();
                        d.setSlashIndex(
                          (prev) =>
                            (prev - 1 + slashCommands.length) %
                            slashCommands.length,
                        );
                      } else if (event.key === "Enter") {
                        const cmd = slashCommands[d.slashIndex];
                        if (cmd) {
                          event.preventDefault();
                          d.runEditorAction(cmd.action, true);
                        }
                      }
                    }}
                    className="absolute top-9 left-0 z-20 w-[300px] overflow-hidden rounded-2xl border border-hairline bg-overlay p-1.5 shadow-xl"
                  >
                    <div className="eyebrow px-2.5 pt-2 pb-1 text-[10px]">
                      Basic
                    </div>
                    {slashCommands.map((command, index) => (
                      <Button
                        variant="custom"
                        key={command.label}
                        type="button"
                        role="menuitem"
                        onMouseEnter={() => d.setSlashIndex(index)}
                        onClick={() => d.runEditorAction(command.action, true)}
                        className={cn(
                          "flex h-9 w-full items-center gap-3 rounded-[10px] px-2 text-left text-sm outline-none hover:bg-hover focus-visible:bg-hover",
                          index === d.slashIndex && "bg-hover",
                        )}
                      >
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-sm border border-hairline text-ink-2">
                          <command.icon className="size-3.5" />
                        </span>
                        <span className="min-w-0 flex-1 truncate">
                          {command.label}
                        </span>
                        {command.hint ? (
                          <span className="font-mono text-[11px] text-ink-3">
                            {command.hint}
                          </span>
                        ) : null}
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
          <section
            className="mx-auto mt-10 w-full max-w-3xl px-4 pb-10"
            aria-label="Doc activity"
          >
            <h2 className="mb-3 text-sm font-semibold">Activity</h2>
            <ActivityFeed
              selector={{ targetType: "doc", targetId: d.doc.id }}
            />
          </section>
        </div>

        <DocSidebar
          splitCanvas={splitCanvas}
          doc={d.doc}
          title={d.title}
          content={d.content}
          canEdit={d.canEdit}
          canCreateTask={d.canCreateTask}
          canComment={d.canComment}
          linksVersion={d.linksVersion}
          saveStatus={d.saveStatus}
          commentsOpen={commentsOpen}
          setCommentsOpen={setCommentsOpen}
          setCommentCount={setCommentCount}
          handleCompileSelectionToTask={d.handleCompileSelectionToTask}
          setLinksVersion={d.setLinksVersion}
        />

        {d.canCreateTask ? (
          <CreateTaskModal
            hideTrigger
            open={d.createTaskOpen}
            onOpenChange={(isOpen) => {
              d.setCreateTaskOpen(isOpen);
              if (!isOpen) d.setPrefillTaskName("");
            }}
            defaultName={d.prefillTaskName}
            linkDocId={d.doc.id}
            defaultProjectId={d.doc.projectId ?? undefined}
            onTaskCreated={() => {
              d.setLinksVersion((value) => value + 1);
              d.setPrefillTaskName("");
            }}
          />
        ) : null}

        {historyOpen && d.doc ? (
          <VersionHistoryPanel
            docId={d.doc.id}
            canEdit={d.canEdit}
            isOpen={historyOpen}
            onClose={() => setHistoryOpen(false)}
            currentUpdatedAt={d.doc.updatedAt}
            onRestore={d.restoreContent}
          />
        ) : null}
      </div>
    </div>
  );
}
