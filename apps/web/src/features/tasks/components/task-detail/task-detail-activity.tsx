"use client";

import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@kyren/ui/shadcn/tabs";
import type { MemberOption, TaskActivityEvent, TaskComment } from "./types";
import { CommentComposer } from "./activity/comment-composer";
import { CommentList, ActivityList } from "./activity/activity-list";

type Props = {
  members: MemberOption[];
  comments: TaskComment[];
  activityEvents: TaskActivityEvent[];
  commentDisabled: boolean;
  onAddComment: (body: string) => Promise<boolean> | boolean | void;
  onUpdateComment?: (commentId: string, body: string) => Promise<boolean>;
  onDeleteComment?: (commentId: string) => Promise<boolean>;
  canComment?: boolean;
  canDeleteAnyComment?: boolean;
  canViewActivity?: boolean;
};

const tabTrigger =
  "h-full flex-none rounded-none px-0 text-sm font-normal data-selected:font-medium";

export function TaskDetailActivity({
  members,
  comments,
  activityEvents,
  commentDisabled,
  onAddComment,
  onUpdateComment,
  onDeleteComment,
  canComment = true,
  canDeleteAnyComment = false,
  canViewActivity = true,
}: Props) {
  const historyEvents = activityEvents.filter(
    (event) => event.type !== "comment.created",
  );

  return (
    <section aria-label="Activity" className="flex flex-col">
      <Tabs defaultValue="comments" className="flex-col gap-3.5">
        <TabsList
          variant="line"
          className="h-auto w-full justify-start gap-5 group-data-[orientation=horizontal]/tabs:h-9"
        >
          <TabsTrigger value="comments" className={tabTrigger}>
            Comments
            <span className="font-mono text-xs text-ink-3">
              {comments.length}
            </span>
          </TabsTrigger>
          {canViewActivity ? (
            <TabsTrigger value="history" className={tabTrigger}>
              History
            </TabsTrigger>
          ) : null}
        </TabsList>

        <TabsContent
          value="comments"
          className="m-0 flex min-w-0 flex-col gap-3.5"
        >
          <CommentList
            comments={comments}
            canDeleteAny={canDeleteAnyComment}
            onUpdateComment={onUpdateComment}
            onDeleteComment={onDeleteComment}
          />
          {canComment ? (
            <CommentComposer
              disabled={commentDisabled}
              onAddComment={onAddComment}
            />
          ) : (
            <p className="text-sm text-ink-3">
              You do not have permission to comment on this task.
            </p>
          )}
        </TabsContent>

        {canViewActivity ? (
          <TabsContent value="history" className="m-0 min-w-0">
            <ActivityList members={members} events={historyEvents} />
          </TabsContent>
        ) : null}
      </Tabs>
    </section>
  );
}
