"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@kyren/ui/shadcn/button";
import { Tabs, TabsList, TabsTrigger } from "@kyren/ui/shadcn/tabs";
import { Layers, MonitorPlay, Pause, Play } from "lucide-react";
import { ModuleScreenOne } from "./module-screen-one";
import { ModuleScreenTwo } from "./module-screen-two";
import { ModuleScreenThree } from "./module-screen-three";
import { buildModuleScreenContext } from "./module-screen-context";

export function ModuleMediaStage({
  slug,
  moduleName,
  screens,
}: {
  slug: string;
  moduleName: string;
  screens: [
    { title: string; desc: string },
    { title: string; desc: string },
    { title: string; desc: string },
  ];
}) {
  const [stageMode, setStageMode] = useState<"video" | "screens">("video");
  const [videoFailed, setVideoFailed] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [activeScreen, setActiveScreen] = useState<0 | 1 | 2>(0);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    setVideoFailed(false);
    setStageMode("video");
    setActiveScreen(0);
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    setPlaying(!reduced);
  }, [slug]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || stageMode !== "video" || videoFailed) return;
    if (playing) {
      void el.play().catch(() => setPlaying(false));
    } else {
      el.pause();
    }
  }, [playing, stageMode, videoFailed, slug]);

  const screenContext = buildModuleScreenContext(slug);

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      void el
        .play()
        .then(() => setPlaying(true))
        .catch(() => {});
    } else {
      el.pause();
      setPlaying(false);
    }
  };

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={videoFailed ? "screens" : stageMode}
          onValueChange={(v) => setStageMode(v as "video" | "screens")}
        >
          <TabsList className="h-auto rounded-xl border border-[var(--line)] bg-[var(--tile2)] p-1">
            {!videoFailed ? (
              <TabsTrigger value="video" className="gap-2 text-xs">
                <MonitorPlay className="size-3.5" aria-hidden="true" />
                Video walkthrough
              </TabsTrigger>
            ) : null}
            <TabsTrigger value="screens" className="gap-2 text-xs">
              <Layers className="size-3.5" aria-hidden="true" />
              Interactive screens
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {stageMode === "video" && !videoFailed ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={togglePlay}
            aria-label={
              playing ? "Pause walkthrough video" : "Play walkthrough video"
            }
          >
            {playing ? (
              <>
                <Pause className="size-3.5" aria-hidden="true" />
                Pause
              </>
            ) : (
              <>
                <Play className="size-3.5" aria-hidden="true" />
                Play
              </>
            )}
          </Button>
        ) : null}
      </div>

      {stageMode === "video" && !videoFailed ? (
        <div
          className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--frame)]"
          style={{ boxShadow: "var(--frame-shadow)" }}
        >
          <video
            key={slug}
            ref={videoRef}
            src={`/videos/modules/${slug}.mp4`}
            poster={`/videos/modules/${slug}.poster.webp`}
            autoPlay={playing}
            muted
            loop
            playsInline
            preload="metadata"
            aria-label={`${moduleName} live walkthrough recording`}
            onError={() => {
              setVideoFailed(true);
              setStageMode("screens");
            }}
            className="block aspect-[16/10] w-full bg-[var(--tile2)] object-cover"
          />
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[260px_1fr]">
          <div className="flex flex-col gap-2">
            {screens.map((scr, idx) => {
              const active = activeScreen === idx;
              return (
                <button
                  key={scr.title}
                  type="button"
                  onClick={() => setActiveScreen(idx as 0 | 1 | 2)}
                  className={`rounded-xl border p-4 text-left transition-colors ${
                    active
                      ? "border-[var(--accent-border)] bg-[var(--tile)]"
                      : "border-[var(--line)] bg-[var(--tile2)] hover:border-[var(--ink3)]"
                  }`}
                >
                  <div className="k-mono text-[11px] text-[var(--ink3)]">
                    Screen 0{idx + 1}
                  </div>
                  <div className="mt-1 text-sm font-semibold text-[var(--ink)]">
                    {scr.title}
                  </div>
                  <div className="mt-1 text-xs leading-relaxed text-[var(--ink2)]">
                    {scr.desc}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="min-w-0">
            {activeScreen === 0 ? <ModuleScreenOne v={screenContext} /> : null}
            {activeScreen === 1 ? <ModuleScreenTwo v={screenContext} /> : null}
            {activeScreen === 2 ? (
              <ModuleScreenThree v={screenContext} />
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
