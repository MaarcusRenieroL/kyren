import { Suspense } from "react";
import type { Metadata } from "next";

import { TicketSettings } from "~/src/components/tickets/ticket-settings";

export const metadata: Metadata = { title: "Ticket settings" };

export default function TicketSettingsPage() {
  return (
    <Suspense>
      <TicketSettings />
    </Suspense>
  );
}
