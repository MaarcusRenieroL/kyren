import type { Metadata } from "next";
import { JSX } from "react";
import { DocsHomePage } from "~/src/components/site/docs/docs-home-page";

export const metadata: Metadata = {
  title: "Documentation",
  description:
    "Complete guides, embedded module walkthrough videos, permission matrices, REST API reference, and self-hosting docs for Kyren.",
};

export default function Page(): JSX.Element {
  return <DocsHomePage />;
}
