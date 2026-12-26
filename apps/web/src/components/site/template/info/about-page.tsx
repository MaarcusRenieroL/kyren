"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@kyren/ui/shadcn/button";
import { Input } from "@kyren/ui/shadcn/input";
import { Label } from "@kyren/ui/shadcn/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@kyren/ui/shadcn/select";
import { Textarea } from "@kyren/ui/shadcn/textarea";
import { CheckCircle2 } from "lucide-react";
import { SitePageHero, SiteSection } from "../../shell/site-layout";
import { SiteShell } from "../../shell/site-shell";
import { TOPICS } from "../../site-data/site-data-legal";

const PRINCIPLES = [
  {
    title: "From request to delivery",
    body: "Connect a support ticket directly to a task, keep its specification in Docs, and discuss the work in the project channel — without glue scripts.",
  },
  {
    title: "Built for organizations",
    body: "People can belong to more than one organization. Each organization controls its own members, custom roles, network allowlists, and enabled modules.",
  },
  {
    title: "Zero seat tax",
    body: "Flat per-module pricing ($0 per seat) means you can invite contractors, stakeholders, and external guests without worrying about per-user overages.",
  },
  {
    title: "Self-hostable by design",
    body: "Run the exact same codebase on your own VM via Docker Compose with Postgres, background jobs, Caddy HTTPS, and encrypted off-machine backups.",
  },
] as const;

export function AboutPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState<string>(TOPICS[0] ?? "Sales");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.includes("@") || !message.trim()) {
      setError("Please enter your name, a valid email address, and a message.");
      return;
    }
    setError(null);
    setSent(true);
  };

  return (
    <SiteShell activeRoute="about">
      <SitePageHero
        title="About Kyren"
        lead="Kyren brings project work, team conversations, knowledge, and business operations into one organization workspace — governed by one permission model and one audit trail."
        bottom={
          <div className="grid gap-4 sm:grid-cols-2">
            {PRINCIPLES.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-[var(--line)] bg-[var(--tile)] p-6"
                style={{ boxShadow: "var(--shadow)" }}
              >
                <h2 className="k-display text-lg font-bold text-[var(--ink)]">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ink2)]">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        }
      />

      <SiteSection id="contact" tone="band" borderBottom={false}>
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <h2 className="k-display text-3xl font-bold tracking-[-0.035em] text-[var(--ink)]">
              Operator & contact
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--ink2)] sm:text-base">
              Kyren is operated for your organization by your deployment
              operator. For privacy requests, data exports, DPA inquiries, or
              enterprise setup, contact your workspace administrator or send a
              note here.
            </p>
          </div>

          <div
            className="rounded-2xl border border-[var(--line)] bg-[var(--tile)] p-6 sm:p-8"
            style={{ boxShadow: "var(--shadow)" }}
          >
            {sent ? (
              <div className="flex flex-col items-start gap-3 py-6">
                <CheckCircle2
                  className="size-6 text-[var(--green)]"
                  aria-hidden="true"
                />
                <h3 className="k-display text-xl font-bold text-[var(--ink)]">
                  Message prepared
                </h3>
                <p className="text-sm text-[var(--ink2)]">
                  Thank you, {name}. Your inquiry regarding{" "}
                  <span className="font-medium text-[var(--ink)]">{topic}</span>{" "}
                  has been recorded for operator follow-up.
                </p>
                <Button
                  type="button"
                  variant="link"
                  onClick={() => {
                    setSent(false);
                    setMessage("");
                  }}
                >
                  Send another note
                </Button>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="about-name">Name</Label>
                    <Input
                      id="about-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Mira Okafor"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="about-email">Work email</Label>
                    <Input
                      id="about-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="mira@company.example"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="about-topic">Topic</Label>
                  <Select value={topic} onValueChange={setTopic}>
                    <SelectTrigger id="about-topic" className="w-full">
                      <SelectValue placeholder="Select a topic" />
                    </SelectTrigger>
                    <SelectContent>
                      {TOPICS.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="about-msg">Message</Label>
                  <Textarea
                    id="about-msg"
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="How can we help?"
                  />
                </div>

                {error ? (
                  <p className="text-xs font-medium text-[var(--rose)]">
                    {error}
                  </p>
                ) : null}

                <Button
                  type="submit"
                  variant="custom"
                  className="inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[var(--btn)] px-5 text-sm font-medium text-[var(--btn-ink)] hover:opacity-90"
                >
                  Send message
                </Button>
              </form>
            )}
          </div>
        </div>
      </SiteSection>
    </SiteShell>
  );
}
