import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { KEYS, type ThreadKey } from "./landing-data";
import { clamp, ease } from "./landing-styles";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

function createThreadMap(initialValue: number): Record<ThreadKey, number> {
  return Object.fromEntries(KEYS.map((key) => [key, initialValue])) as Record<
    ThreadKey,
    number
  >;
}

function measureSegment(
  key: ThreadKey,
  rect: DOMRect,
  anchorY: number,
): number {
  switch (key) {
    case "s2b":
      return clamp((anchorY - rect.top) / 170);
    case "s3b":
      return clamp((anchorY - rect.top) / 80);
    case "s4":
      return clamp((anchorY - (rect.top + 80)) / Math.max(1, rect.height - 80));
    case "s5x":
      return rect.height > 20
        ? clamp((anchorY - rect.top) / Math.max(1, rect.height))
        : clamp((anchorY - (rect.top - 140)) / 220);
    case "s6b":
      return clamp((anchorY - rect.top) / 80);
    case "s6c":
      return clamp((anchorY - (rect.top + 80)) / Math.max(1, rect.height));
    default:
      return clamp((anchorY - rect.top) / Math.max(1, rect.height));
  }
}

export function useLandingScroll(rootRef: RefObject<HTMLDivElement | null>) {
  const [f, setF] = useState<Record<ThreadKey, number>>(() =>
    createThreadMap(0),
  );
  const [vw, setVw] = useState<number | null>(null);
  const [reduced, setReduced] = useState(false);
  const lastFRef = useRef<Record<ThreadKey, number>>(createThreadMap(0));

  const measure = useCallback(() => {
    const root = rootRef.current;
    if (!root) return;

    const nextVw = root.offsetWidth;
    setVw((prev) => (prev === nextVw ? prev : nextVw));

    const vh = window.innerHeight;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
    const scrollFrac = clamp(window.scrollY / maxScroll);
    const endBoost = clamp((scrollFrac - 0.82) / 0.18);
    const anchorY = vh * (0.52 + endBoost * 0.48);

    const next = {} as Record<ThreadKey, number>;
    let changed = false;

    for (const key of KEYS) {
      let value = 0;
      if (reduced) {
        value = 1;
      } else {
        const el = root.querySelector<HTMLElement>(`[data-thread="${key}"]`);
        if (el) {
          value = measureSegment(key, el.getBoundingClientRect(), anchorY);
        }
      }
      next[key] = value;
      if (Math.abs(value - lastFRef.current[key]) > 0.001) {
        changed = true;
      }
    }

    if (changed) {
      lastFRef.current = next;
      setF(next);
    }
  }, [reduced, rootRef]);

  useIsomorphicLayoutEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);

    const onMotionChange = () => setReduced(query.matches);
    query.addEventListener("change", onMotionChange);

    let frame = 0;
    const schedule = () => {
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          measure();
        });
      }
    };

    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);

    const root = rootRef.current;
    const observer =
      typeof ResizeObserver !== "undefined" && root
        ? new ResizeObserver(schedule)
        : null;
    if (observer && root) {
      observer.observe(root);
    }

    return () => {
      query.removeEventListener("change", onMotionChange);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [measure, rootRef]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || reduced) return;

    const targets = Array.from(
      root.querySelectorAll<HTMLElement>(
        [
          "h2",
          "h2 + p",
          "#product [data-rv]",
          "#modules h3",
          "#modules .l-lift",
          "#modules [data-dim]",
          "#control [data-rv]",
          "#control [role=row]",
          "#control li",
          "[data-rv]",
        ].join(","),
      ),
    );
    const items = Array.from(new Set(targets)).map((el) => {
      const siblings = el.parentElement
        ? Array.from(el.parentElement.children)
        : [];

      el.classList.add("l-rv");

      return { el, order: Math.min(siblings.indexOf(el), 6), last: -1 };
    });
    let frame = 0;

    const update = () => {
      frame = 0;
      const vh = window.innerHeight;

      for (const item of items) {
        const top = item.el.getBoundingClientRect().top + item.order * 26;
        const t = ease(clamp((vh * 0.98 - top) / (vh * 0.3)));

        if (Math.abs(t - item.last) > 0.004) {
          item.last = t;
          item.el.style.setProperty("--rv", t.toFixed(3));
        }
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);

    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);

      for (const item of items) {
        item.el.classList.remove("l-rv");
        item.el.style.removeProperty("--rv");
      }
    };
  }, [reduced, rootRef]);

  return { f, vw, reduced };
}
