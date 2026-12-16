import dns from "node:dns";
import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

import { Agent, fetch as pinnedFetch } from "undici";

export type Preview = {
  url: string;
  title: string | null;
  description: string | null;
  image: string | null;
  siteName: string | null;
};

const MAX_BYTES = 512 * 1024;
const TIMEOUT_MS = 4000;

const blocked = new BlockList();

for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  blocked.addSubnet(network, prefix, "ipv4");
}

for (const [network, prefix] of [
  ["::", 128],
  ["::1", 128],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
  // NAT64, Teredo and 6to4 carry an IPv4 address inside an IPv6 one, which
  // could point at an internal host.
  ["64:ff9b::", 96],
  ["64:ff9b:1::", 48],
  ["2001::", 32],
  ["2002::", 16],
] as const) {
  blocked.addSubnet(network, prefix, "ipv6");
}

// IPv4-mapped addresses never belong in a public URL. Kept apart because a
// BlockList treats every plain IPv4 address as mapped and would match it.
const mapped = new BlockList();

mapped.addSubnet("::ffff:0:0", 96, "ipv6");

/** Addresses a server must never fetch on someone's behalf. */
export function isPrivateAddress(address: string) {
  const family = isIP(address);

  // Anything that is not a literal address cannot be vouched for.
  if (!family) return true;

  if (family === 6) {
    return blocked.check(address, "ipv6") || mapped.check(address, "ipv6");
  }

  return blocked.check(address, "ipv4");
}

/** True when the address is a public web address that is safe to fetch. */
export async function isSafeUrl(value: string) {
  let url: URL;

  try {
    url = new URL(value);
  } catch {
    return false;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  if (url.username || url.password) return false;
  if (url.port && !["80", "443"].includes(url.port)) return false;

  const host = url.hostname.replace(/^\[|\]$/g, "");

  if (host === "localhost" || host.endsWith(".localhost")) return false;
  if (isIP(host)) return !isPrivateAddress(host);

  try {
    const addresses = await lookup(host, { all: true });

    return (
      addresses.length > 0 &&
      addresses.every((entry) => !isPrivateAddress(entry.address))
    );
  } catch {
    return false;
  }
}

/**
 * Resolves a host for the actual connection and refuses it if any answer is a
 * private address. The check and the connection use the same answer, so a name
 * that changes its address between the two cannot reach an internal host.
 */
export function safeLookup(
  hostname: string,
  options: dns.LookupOptions,
  callback: (
    error: Error | null,
    address: string | dns.LookupAddress[],
    family?: number,
  ) => void,
) {
  dns.lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, "");

    const list = addresses as unknown as dns.LookupAddress[];

    if (!list.length || list.some((entry) => isPrivateAddress(entry.address))) {
      return callback(new Error("That address is not allowed."), "");
    }

    if (options.all) return callback(null, list);

    callback(null, list[0]!.address, list[0]!.family);
  });
}

const agent = new Agent({
  connect: { lookup: safeLookup as never },
  // Slow servers are cut off by the caller's timeout; keep no idle sockets.
  pipelining: 0,
  keepAliveTimeout: 1,
});

export function meta(html: string, ...names: string[]) {
  const tags = html.match(/<meta\b[^>]*>/gi) ?? [];

  for (const name of names) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const namePattern = new RegExp(
      `\\b(?:property|name)=["']${escaped}["']`,
      "i",
    );

    for (const tag of tags) {
      if (!namePattern.test(tag)) continue;

      const content = tag.match(/\bcontent=["']([^"']*)["']/i)?.[1];

      if (content) return decode(content.trim());
    }
  }

  return null;
}

export function safeImageUrl(
  raw: string | null,
  baseUrl: string,
): string | null {
  if (!raw) return null;

  try {
    const parsed = new URL(raw, baseUrl);

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }

    return parsed.toString();
  } catch {
    return null;
  }
}

function decode(text: string) {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .slice(0, 400);
}

/** The title, description and image a page describes itself with. */
export async function fetchPreview(value: string): Promise<Preview | null> {
  if (!(await isSafeUrl(value))) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    // Redirects are followed by hand so each hop is checked too.
    let url = value;

    for (let hop = 0; hop < 3; hop += 1) {
      const response = await pinnedFetch(url, {
        dispatcher: agent,
        signal: controller.signal,
        redirect: "manual",
        headers: {
          "user-agent": "KyrenLinkPreview/1.0",
          accept: "text/html",
        },
      });

      if (response.status >= 300 && response.status < 400) {
        await response.body?.cancel().catch(() => undefined);
        const next = response.headers.get("location");

        if (!next) return null;

        url = new URL(next, url).toString();

        if (!(await isSafeUrl(url))) return null;

        continue;
      }

      const type = response.headers.get("content-type") ?? "";

      if (!response.ok || !type.includes("text/html") || !response.body) {
        await response.body?.cancel().catch(() => undefined);
        return null;
      }

      const reader = response.body.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;

      while (size < MAX_BYTES) {
        const { done, value: chunk } = await reader.read();

        if (done || !chunk) break;

        chunks.push(chunk);
        size += chunk.length;
      }

      void reader.cancel().catch(() => undefined);

      const html = Buffer.concat(chunks).toString("utf8");
      const title =
        meta(html, "og:title", "twitter:title") ??
        (html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]
          ? decode(html.match(/<title[^>]*>([^<]*)<\/title>/i)![1]!.trim())
          : null);
      const image = meta(html, "og:image", "twitter:image");

      return {
        url: value,
        title,
        description: meta(html, "og:description", "description"),
        image: safeImageUrl(image, url),
        siteName: meta(html, "og:site_name") ?? new URL(url).hostname,
      };
    }

    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** External addresses written in a message body. */
export function externalUrls(body: string) {
  const urls = body.match(/https?:\/\/[^\s<>)\]]+/g) ?? [];

  return [...new Set(urls.map((url) => url.replace(/[.,;:!?]+$/, "")))].slice(
    0,
    3,
  );
}

/**
 * Sends a POST to a public address and reports the status. Used for
 * webhooks: the connection is pinned to checked addresses, redirects are not
 * followed (a 3xx counts as a failure) and a slow receiver is cut off.
 */
export async function postSafely(
  value: string,
  body: string,
  headers: Record<string, string>,
  timeoutMs = 8000,
) {
  if (!(await isSafeUrl(value))) {
    throw new Error("That address is not allowed.");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await pinnedFetch(value, {
      method: "POST",
      dispatcher: agent,
      signal: controller.signal,
      redirect: "manual",
      headers,
      body,
    });

    // The body is not needed; free the socket.
    await response.body?.cancel().catch(() => undefined);

    return response.status;
  } finally {
    clearTimeout(timer);
  }
}
