import type { ReactNode } from "react";

import { ChatShell } from "~/src/components/chat/chat-shell";
import { AuthorizationBoundary } from "~/src/components/workspace/authorization/authorization-boundary";
import { getModuleAccess, requireModule } from "~/src/lib/dashboard-context";

export default async function ChatLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  await requireModule("chat");

  const allowed = await getModuleAccess("chat.view");

  return (
    <AuthorizationBoundary isAllowed={allowed} permission="chat.view">
      <ChatShell>{children}</ChatShell>
    </AuthorizationBoundary>
  );
}
