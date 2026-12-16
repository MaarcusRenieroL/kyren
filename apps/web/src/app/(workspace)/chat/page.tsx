import type { Metadata } from "next";

export const metadata: Metadata = { title: "Chat" };

// The channel list lives in the layout; on desktop this is the empty pane.
export default function ChatPage() {
  return (
    <>
      <h1 className="sr-only md:hidden">Chat</h1>
      <div className="hidden flex-1 flex-col items-center justify-center gap-2 px-6 text-center md:flex">
        <p className="eyebrow">Chat</p>
        <h1 className="font-display font-semibold text-xl tracking-tight text-ink">
          Pick a conversation.
        </h1>
        <p className="max-w-sm text-[15px] text-ink-2">
          Choose a channel or message from the list, or start a new one.
        </p>
      </div>
    </>
  );
}
