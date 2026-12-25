"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@kyren/ui/shadcn/badge";
import { Button } from "@kyren/ui/shadcn/button";
import { Tabs, TabsList, TabsTrigger } from "@kyren/ui/shadcn/tabs";
import {
  Layers,
  Maximize2,
  Minimize2,
  MonitorPlay,
  Pause,
  Play,
  Repeat,
} from "lucide-react";
import { MD } from "../site-data/site-data-modules";
import { buildModuleScreenContext } from "../template/module-detail/module-screen-context";
import { ModuleScreenOne } from "../template/module-detail/module-screen-one";
import { ModuleScreenThree } from "../template/module-detail/module-screen-three";
import { ModuleScreenTwo } from "../template/module-detail/module-screen-two";
import type { DocVideoConfig } from "./types";

function formatTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

const SPEED_OPTIONS = [0.5, 1, 1.5, 2] as const;

export function DocsMediaStage({ video }: { video: DocVideoConfig }) {
  const {
    moduleSlug,
    title,
    caption,
    highlights,
    showInteractiveScreens = true,
  } = video;

  const [stageMode, setStageMode] = useState<"video" | "screens">("video");
  const [videoFailed, setVideoFailed] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [loop, setLoop] = useState(true);
  const [speed, setSpeed] = useState<(typeof SPEED_OPTIONS)[number]>(1);
  const [expanded, setExpanded] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [activeScreen, setActiveScreen] = useState<0 | 1 | 2>(0);

  const videoRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  const md = MD[moduleSlug] ?? MD.tasks;
  const screens = useMemo(
    () =>
      [
        { title: md.s1t as string, desc: md.s1d as string },
        { title: md.s2t as string, desc: md.s2d as string },
        { title: md.s3t as string, desc: md.s3d as string },
      ] as const,
    [md],
  );
  const screenContext = useMemo(
    () => buildModuleScreenContext(moduleSlug),
    [moduleSlug],
  );

  useEffect(() => {
    setVideoFailed(false);
    setStageMode("video");
    setActiveScreen(0);
    setCurrentTime(0);
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    setPlaying(!reduced);
  }, [moduleSlug]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || stageMode !== "video" || videoFailed) return;
    el.playbackRate = speed;
    if (playing) {
      void el.play().catch(() => setPlaying(false));
    } else {
      el.pause();
    }
  }, [playing, speed, stageMode, videoFailed, moduleSlug]);

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      void el
        .play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
    } else {
      el.pause();
      setPlaying(false);
    }
  };

  const seekTo = (seconds: number) => {
    setStageMode("video");
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = Math.min(seconds, el.duration || seconds);
    setCurrentTime(el.currentTime);
    void el
      .play()
      .then(() => setPlaying(true))
      .catch(() => {});
  };

  const cycleSpeed = () => {
    const nextIdx = (SPEED_OPTIONS.indexOf(speed) + 1) % SPEED_OPTIONS.length;
    setSpeed(SPEED_OPTIONS[nextIdx]!);
  };

  const toggleFullscreen = () => {
    const target = frameRef.current ?? videoRef.current;
    if (!target) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void target.requestFullscreen?.().catch(() => {});
    }
  };

  return (
    <div
      className={`my-8 rounded-2xl border border-[var(--line)] bg-[var(--tile)] p-4 sm:p-5 ${
        expanded ? "ring-1 ring-[var(--accent-border)]" : ""
      }`}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="signal" className="k-mono text-[11px]">
              Walkthrough video
            </Badge>
            {video.durationLabel ? (
              <span className="k-mono text-xs text-[var(--ink3)]">
                {video.durationLabel}
              </span>
            ) : null}
          </div>
          <h2 className="k-display mt-1.5 text-lg font-semibold tracking-[-0.02em] text-[var(--ink)]">
            {title}
          </h2>
          <p className="mt-0.5 text-sm text-[var(--ink2)]">{caption}</p>
        </div>

        {showInteractiveScreens ? (
          <Tabs
            value={videoFailed ? "screens" : stageMode}
            onValueChange={(v) => setStageMode(v as "video" | "screens")}
          >
            <TabsList className="h-auto rounded-xl border border-[var(--line)] bg-[var(--tile2)] p-1">
              {!videoFailed ? (
                <TabsTrigger value="video" className="gap-1.5 text-xs">
                  <MonitorPlay className="size-3.5" aria-hidden="true" />
                  Video
                </TabsTrigger>
              ) : null}
              <TabsTrigger value="screens" className="gap-1.5 text-xs">
                <Layers className="size-3.5" aria-hidden="true" />
                Interactive UI
              </TabsTrigger>
            </TabsList>
          </Tabs>
        ) : null}
      </div>

      {stageMode === "video" && !videoFailed ? (
        <div
          ref={frameRef}
          className="overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--frame)]"
          style={{ boxShadow: "var(--frame-shadow)" }}
        >
          <video
            key={moduleSlug}
            ref={videoRef}
            src={`/videos/modules/${moduleSlug}.mp4`}
            poster={`/videos/modules/${moduleSlug}.poster.webp`}
            autoPlay={playing}
            muted
            loop={loop}
            playsInline
            preload="metadata"
            aria-label={`${title} walkthrough video`}
            onLoadedMetadata={(e) => {
              setDuration(e.currentTarget.duration || 0);
            }}
            onTimeUpdate={(e) => {
              setCurrentTime(e.currentTarget.currentTime || 0);
            }}
            onEnded={() => {
              if (!loop) setPlaying(false);
            }}
            onError={() => {
              setVideoFailed(true);
              setStageMode("screens");
            }}
            onClick={togglePlay}
            className={`block w-full cursor-pointer bg-[var(--tile2)] object-cover ${
              expanded ? "aspect-[16/9]" : "aspect-[16/10]"
            }`}
          />

          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--line)] bg-[var(--tile2)] px-3 py-2">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={togglePlay}
              aria-label={playing ? "Pause video" : "Play video"}
              className="size-7 text-[var(--ink)]"
            >
              {playing ? (
                <Pause className="size-3.5" aria-hidden="true" />
              ) : (
                <Play className="size-3.5" aria-hidden="true" />
              )}
            </Button>

            <span className="k-mono min-w-[78px] text-[11px] text-[var(--ink3)]">
              {formatTimecode(currentTime)} / {formatTimecode(duration)}
            </span>

            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.1}
              value={Math.min(currentTime, duration || 1)}
              aria-label="Seek video timeline"
              onChange={(e) => seekTo(Number(e.target.value))}
              className="h-1.5 min-w-[100px] flex-1 cursor-pointer accent-[var(--accent)]"
            />

            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={cycleSpeed}
              aria-label={`Playback speed ${speed}x`}
              className="k-mono h-7 px-2 text-[11px] text-[var(--ink2)]"
            >
              {speed}×
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => setLoop((prev) => !prev)}
              aria-label={loop ? "Disable loop" : "Enable loop"}
              aria-pressed={loop}
              className={`size-7 ${
                loop ? "text-[var(--accent)]" : "text-[var(--ink3)]"
              }`}
            >
              <Repeat className="size-3.5" aria-hidden="true" />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => setExpanded((prev) => !prev)}
              aria-label={expanded ? "Compact player" : "Expand player"}
              className="hidden size-7 text-[var(--ink2)] sm:inline-flex"
            >
              {expanded ? (
                <Minimize2 className="size-3.5" aria-hidden="true" />
              ) : (
                <Maximize2 className="size-3.5" aria-hidden="true" />
              )}
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={toggleFullscreen}
              aria-label="Fullscreen video"
              className="h-7 px-2 text-[11px] text-[var(--ink2)]"
            >
              Full
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[220px_1fr]">
          <div className="flex flex-col gap-2">
            {screens.map((scr, idx) => {
              const active = activeScreen === idx;
              return (
                <button
                  key={scr.title}
                  type="button"
                  onClick={() => setActiveScreen(idx as 0 | 1 | 2)}
                  className={`rounded-xl border p-3 text-left transition-colors ${
                    active
                      ? "border-[var(--accent-border)] bg-[var(--bg)]"
                      : "border-[var(--line)] bg-[var(--tile2)] hover:border-[var(--ink3)]"
                  }`}
                >
                  <div className="k-mono text-[10px] text-[var(--ink3)]">
                    Screen 0{idx + 1}
                  </div>
                  <div className="mt-0.5 text-xs font-semibold text-[var(--ink)]">
                    {scr.title}
                  </div>
                  <div className="mt-1 text-[11px] leading-relaxed text-[var(--ink2)]">
                    {scr.desc}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="min-w-0 overflow-hidden rounded-xl border border-[var(--line)]">
            {activeScreen === 0 ? <ModuleScreenOne v={screenContext} /> : null}
            {activeScreen === 1 ? <ModuleScreenTwo v={screenContext} /> : null}
            {activeScreen === 2 ? (
              <ModuleScreenThree v={screenContext} />
            ) : null}
          </div>
        </div>
      )}

      {highlights.length > 0 ? (
        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {highlights.map((item, idx) => {
            const nextSec =
              highlights[idx + 1]?.seconds ?? Number.POSITIVE_INFINITY;
            const isCurrent =
              stageMode === "video" &&
              currentTime >= item.seconds &&
              currentTime < nextSec;
            return (
              <button
                key={`${item.time}-${item.title}`}
                type="button"
                onClick={() => seekTo(item.seconds)}
                className={`group rounded-xl border p-3 text-left transition-colors ${
                  isCurrent
                    ? "border-[var(--accent-border)] bg-[var(--tile2)]"
                    : "border-[var(--line)] bg-[var(--bg)] hover:border-[var(--accent-border)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="k-mono rounded bg-[var(--tile2)] px-1.5 py-0.5 text-[11px] text-[var(--accent)]">
                    {item.time}
                  </span>
                  <span className="text-[11px] text-[var(--ink3)] group-hover:text-[var(--ink)]">
                    {isCurrent ? "Playing" : "Jump →"}
                  </span>
                </div>
                <div className="mt-1.5 text-xs font-semibold text-[var(--ink)]">
                  {item.title}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ink2)]">
                  {item.detail}
                </p>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
