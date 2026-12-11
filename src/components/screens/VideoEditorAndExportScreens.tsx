import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Captions,
  Check,
  Download,
  FileText,
  Film,
  FolderOpen,
  Loader2,
  Mic,
  MoreHorizontal,
  Music,
  Pause,
  Play,
  RefreshCw,
  Share2,
  Type,
} from 'lucide-react';
import type {
  RenderJobStatus,
  StudioProject,
  SubtitleStyle,
  TransitionStyle,
  VideoResolution,
} from '../../types/studio';
import { resolveStoredMediaUrl } from '../../lib/apiClient';
import {
  buildSubtitleCues,
  formatDurationCompact,
  getStyleMeta,
  getTotalDurationSec,
  MUSIC_TRACKS,
  VOICE_OPTIONS,
} from '../../utils/studioLogic';

interface VideoEditorProps {
  project: StudioProject;
  onUpdateProject: (patch: Partial<StudioProject>) => void;
  onBackToScenes: () => void;
  onGoToExport: () => void;
}

type EditorToolTab = 'subtitle' | 'music' | 'voice' | 'text' | 'more';

export const VideoEditorScreen: React.FC<VideoEditorProps> = ({
  project,
  onUpdateProject,
  onBackToScenes,
  onGoToExport,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [activeTool, setActiveTool] = useState<EditorToolTab>('subtitle');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastAudioUrlRef = useRef<string>('');

  const styleMeta = getStyleMeta(project.visualStyle);
  const totalDuration = useMemo(
    () => getTotalDurationSec(project.scenes, project.includeIntro, project.includeOutro),
    [project.scenes, project.includeIntro, project.includeOutro]
  );

  const subtitles = useMemo(
    () => buildSubtitleCues(project.scenes, project.includeIntro ? 2 : 0),
    [project.scenes, project.includeIntro]
  );

  const activeFrame = useMemo(() => {
    let cursor = 0;
    if (project.includeIntro) {
      if (currentTime < 2) {
        return { kind: 'intro' as const, localProgress: currentTime / 2 };
      }
      cursor += 2;
    }
    for (let i = 0; i < project.scenes.length; i++) {
      const s = project.scenes[i];
      const dur = Math.max(1, Number(s.durationSec) || 4);
      if (currentTime < cursor + dur) {
        return {
          kind: 'scene' as const,
          scene: s,
          index: i,
          localProgress: (currentTime - cursor) / dur,
        };
      }
      cursor += dur;
    }
    return { kind: 'outro' as const, localProgress: 0.5 };
  }, [currentTime, project.includeIntro, project.scenes]);

  const activeCue = useMemo(
    () => subtitles.find((c) => currentTime >= c.startSec && currentTime < c.endSec) || null,
    [subtitles, currentTime]
  );

  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        if (next >= totalDuration) {
          setIsPlaying(false);
          return 0;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, totalDuration]);

  useEffect(() => {
    if (!isPlaying) {
      audioRef.current?.pause();
      return;
    }
    if (activeFrame.kind === 'scene' && activeFrame.scene.audioUrl) {
      const url = activeFrame.scene.audioUrl;
      if (lastAudioUrlRef.current !== url) {
        lastAudioUrlRef.current = url;
        if (audioRef.current) {
          audioRef.current.src = url;
          audioRef.current.playbackRate = project.narrationSpeed;
          void audioRef.current.play().catch(() => {});
        }
      }
    }
  }, [isPlaying, activeFrame, project.narrationSpeed]);

  useEffect(() => {
    const audioEl = audioRef.current;
    return () => {
      audioEl?.pause();
    };
  }, []);

  const playheadPercent = totalDuration > 0 ? Math.min(100, (currentTime / totalDuration) * 100) : 0;

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <audio ref={audioRef} className="hidden" />

      {/* Header matching Reference Screen 9: ← Video Editor + 1080P Dropdown */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToScenes}
            aria-label="Back to Preview Scenes"
            className="w-10 h-10 rounded-full studio-card flex items-center justify-center text-violet-200 hover:text-white shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <p className="text-xs font-semibold text-fuchsia-300">Step 5 of 5</p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Video Editor</h1>
          </div>
        </div>

        <select
          aria-label="Export Resolution"
          value={project.resolution}
          onChange={(e) => onUpdateProject({ resolution: e.target.value as VideoResolution })}
          className="min-h-[40px] rounded-full bg-[#191236] border border-violet-400/35 px-4 text-xs font-bold font-mono-tabular text-white focus:outline-none focus:border-cyan-400"
        >
          <option value="1080p">1080P</option>
          <option value="720p">720P</option>
        </select>
      </div>

      {/* Main Editor Frame matching Reference Screen 9 */}
      <div className="rounded-3xl studio-card p-4 sm:p-6 space-y-5">
        {/* Video Preview Stage */}
        <div className="flex flex-col items-center gap-4">
          <div className="relative w-full max-w-[320px] aspect-[9/16] sm:max-w-[540px] sm:aspect-[16/10] rounded-2xl overflow-hidden bg-[#090517] border border-violet-400/30 shadow-2xl shadow-purple-950/70">
            {activeFrame.kind === 'intro' ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center studio-aurora-bg">
                <p className="text-xs font-semibold text-fuchsia-300 mb-2">Julie Ai</p>
                <p className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
                  {project.title}
                </p>
                <p className="text-xs text-violet-200/75 mt-2">9:16 Vertical Short</p>
              </div>
            ) : activeFrame.kind === 'outro' ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center studio-aurora-bg">
                <p className="font-display text-xl sm:text-2xl font-bold text-white">
                  Created with Julie Ai
                </p>
                <p className="text-xs text-cyan-300 mt-1.5">Follow for more AI stories</p>
              </div>
            ) : (
              <img
                src={activeFrame.scene.imageUrl || styleMeta.previewImage}
                alt={activeFrame.scene.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-150"
                style={{
                  transform:
                    activeFrame.scene.cameraMotion === 'zoom_in'
                      ? `scale(${1 + activeFrame.localProgress * 0.1})`
                      : activeFrame.scene.cameraMotion === 'zoom_out'
                        ? `scale(${1.1 - activeFrame.localProgress * 0.1})`
                        : 'scale(1.04)',
                }}
              />
            )}

            {/* Central Play/Pause Tap Overlay matching Reference Screen 9 */}
            <button
              type="button"
              onClick={() => {
                lastAudioUrlRef.current = '';
                setIsPlaying((p) => !p);
              }}
              aria-label={isPlaying ? 'Pause video preview' : 'Play video preview'}
              className="absolute inset-0 flex items-center justify-center bg-black/15 hover:bg-black/25 transition-colors group"
            >
              <span
                className={`w-14 h-14 rounded-full bg-black/55 border border-white/30 text-white flex items-center justify-center backdrop-blur-sm transition-opacity ${
                  isPlaying ? 'opacity-0 group-hover:opacity-100' : 'opacity-100'
                }`}
              >
                {isPlaying ? (
                  <Pause className="w-6 h-6" />
                ) : (
                  <Play className="w-6 h-6 fill-current ml-0.5" />
                )}
              </span>
            </button>

            {/* Live Synchronized Subtitle Overlay */}
            {activeCue && (
              <div
                className={`absolute inset-x-4 flex justify-center pointer-events-none ${
                  project.subtitleStyle === 'bold_center' ? 'bottom-16' : 'bottom-5'
                }`}
              >
                <p
                  className={`text-center px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold leading-snug ${
                    project.subtitleStyle === 'karaoke_highlight'
                      ? 'bg-violet-600/95 text-white'
                      : 'bg-black/80 text-white'
                  }`}
                >
                  {activeCue.text}
                </p>
              </div>
            )}
          </div>

          {/* Scrubber & Timecode Row */}
          <div className="w-full flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                lastAudioUrlRef.current = '';
                setIsPlaying((p) => !p);
              }}
              aria-label={isPlaying ? 'Pause timeline' : 'Play timeline'}
              className="w-9 h-9 rounded-full bg-violet-600/35 border border-violet-400/40 text-white flex items-center justify-center shrink-0 hover:bg-violet-600/55"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>
            <input
              type="range"
              aria-label="Timeline playhead position"
              min={0}
              max={totalDuration}
              step={0.1}
              value={currentTime}
              onChange={(e) => setCurrentTime(Number(e.target.value))}
              className="flex-1 accent-fuchsia-500"
            />
            <span className="text-xs font-mono-tabular text-violet-200 shrink-0">
              {formatDurationCompact(currentTime)} / {formatDurationCompact(totalDuration)}
            </span>
          </div>
        </div>

        {/* Visual Filmstrip Timeline Track matching Reference Screen 9 */}
        <div className="relative rounded-2xl bg-[#0B0720] border border-violet-400/20 p-2 overflow-hidden">
          <div className="flex items-stretch gap-1.5 overflow-x-auto">
            {project.includeIntro && (
              <button
                type="button"
                onClick={() => setCurrentTime(0)}
                className="w-16 h-14 rounded-lg bg-gradient-to-br from-violet-900/70 to-indigo-950 border border-violet-400/30 text-[10px] font-semibold text-violet-100 shrink-0 flex items-center justify-center"
              >
                Intro 2s
              </button>
            )}
            {project.scenes.map((scene, idx) => {
              const startSec =
                (project.includeIntro ? 2 : 0) +
                project.scenes.slice(0, idx).reduce((acc, s) => acc + Math.max(2, s.durationSec), 0);
              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => setCurrentTime(startSec + 0.1)}
                  className="relative flex-1 min-w-[96px] h-14 rounded-lg overflow-hidden border border-violet-400/35 hover:border-cyan-400 transition-colors"
                >
                  <img
                    src={scene.imageUrl || styleMeta.previewImage}
                    alt={`Timeline clip ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute inset-x-0 bottom-0 bg-black/70 px-1.5 py-0.5 text-[10px] font-mono-tabular text-white flex items-center justify-between">
                    <span className="truncate">S{idx + 1}</span>
                    <span>{scene.durationSec}s</span>
                  </span>
                </button>
              );
            })}
            {project.includeOutro && (
              <button
                type="button"
                onClick={() => setCurrentTime(Math.max(0, totalDuration - 1.5))}
                className="w-16 h-14 rounded-lg bg-gradient-to-br from-indigo-950 to-fuchsia-950 border border-violet-400/30 text-[10px] font-semibold text-violet-100 shrink-0 flex items-center justify-center"
              >
                Outro 2s
              </button>
            )}
          </div>
          {/* Playhead Needle */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1 bottom-1 w-0.5 bg-white shadow-[0_0_8px_#22D3EE]"
            style={{ left: `${playheadPercent}%` }}
          />
        </div>

        {/* 5-Icon Editor Toolbar matching Reference Screen 9: Subtitle | Music | Voice | Text | More */}
        <div className="grid grid-cols-5 gap-2 border-t border-b border-violet-400/15 py-3">
          {(
            [
              { id: 'subtitle', label: 'Subtitle', icon: <Captions className="w-5 h-5" /> },
              { id: 'music', label: 'Music', icon: <Music className="w-5 h-5" /> },
              { id: 'voice', label: 'Voice', icon: <Mic className="w-5 h-5" /> },
              { id: 'text', label: 'Text', icon: <Type className="w-5 h-5" /> },
              { id: 'more', label: 'More', icon: <MoreHorizontal className="w-5 h-5" /> },
            ] as Array<{ id: EditorToolTab; label: string; icon: React.ReactNode }>
          ).map((tool) => {
            const active = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => setActiveTool(tool.id)}
                className={`min-h-[54px] rounded-2xl flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'bg-violet-600/35 border border-fuchsia-400/50 text-white'
                    : 'text-violet-300/80 hover:text-white hover:bg-white/5'
                }`}
              >
                {tool.icon}
                <span>{tool.label}</span>
              </button>
            );
          })}
        </div>

        {/* Contextual Compact Tool Controls */}
        <div className="rounded-2xl studio-card-inner p-4">
          {activeTool === 'subtitle' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="subtitle-style" className="text-xs font-semibold text-white">
                  Auto-Synchronized Subtitle Style ({subtitles.length} cues)
                </label>
                <select
                  id="subtitle-style"
                  value={project.subtitleStyle}
                  onChange={(e) =>
                    onUpdateProject({ subtitleStyle: e.target.value as SubtitleStyle })
                  }
                  className="min-h-[38px] rounded-xl bg-[#161030] border border-violet-400/25 px-3 text-xs text-white"
                >
                  <option value="cinema_bottom">Cinema Bottom Bar</option>
                  <option value="bold_center">Bold Center Shorts</option>
                  <option value="karaoke_highlight">Violet Highlight</option>
                </select>
              </div>
              <div className="max-h-24 overflow-y-auto space-y-1.5">
                {subtitles.map((cue) => (
                  <div
                    key={cue.index}
                    className="flex items-center justify-between gap-3 text-xs text-violet-200/85"
                  >
                    <span className="truncate">{cue.text}</span>
                    <span className="font-mono-tabular text-[11px] text-cyan-300/80 shrink-0">
                      {cue.startSec.toFixed(1)}s–{cue.endSec.toFixed(1)}s
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTool === 'music' && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label htmlFor="editor-music" className="text-xs font-semibold text-white">
                Background Music Soundtrack
              </label>
              <select
                id="editor-music"
                value={project.musicTrack}
                onChange={(e) => onUpdateProject({ musicTrack: e.target.value })}
                className="min-h-[40px] rounded-xl bg-[#161030] border border-violet-400/25 px-3 text-xs text-white"
              >
                {MUSIC_TRACKS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} — {m.mood}
                  </option>
                ))}
              </select>
            </div>
          )}

          {activeTool === 'voice' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="space-y-1">
                <label htmlFor="editor-voice-select" className="text-xs font-semibold text-white block">
                  AI Narrator Voice
                </label>
                <select
                  id="editor-voice-select"
                  value={project.voiceName}
                  onChange={(e) => onUpdateProject({ voiceName: e.target.value })}
                  className="w-full min-h-[40px] rounded-xl bg-[#161030] border border-violet-400/25 px-3 text-xs text-white"
                >
                  {VOICE_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-violet-200">Narration Speed</span>
                  <span className="font-mono-tabular text-cyan-300">
                    {project.narrationSpeed.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Narration speed"
                  min={0.75}
                  max={1.35}
                  step={0.05}
                  value={project.narrationSpeed}
                  onChange={(e) => onUpdateProject({ narrationSpeed: Number(e.target.value) })}
                  className="w-full accent-fuchsia-500"
                />
              </div>
            </div>
          )}

          {activeTool === 'text' && (
            <div className="flex flex-wrap items-center gap-6">
              <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-white cursor-pointer min-h-[38px]">
                <input
                  type="checkbox"
                  checked={project.includeIntro}
                  onChange={(e) => onUpdateProject({ includeIntro: e.target.checked })}
                  className="w-4 h-4 accent-fuchsia-500 rounded"
                />
                <span>Include 2s Title Intro Card</span>
              </label>
              <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-white cursor-pointer min-h-[38px]">
                <input
                  type="checkbox"
                  checked={project.includeOutro}
                  onChange={(e) => onUpdateProject({ includeOutro: e.target.checked })}
                  className="w-4 h-4 accent-fuchsia-500 rounded"
                />
                <span>Include 2s Outro Card</span>
              </label>
            </div>
          )}

          {activeTool === 'more' && (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <label htmlFor="transition-select" className="text-xs font-semibold text-white">
                  Scene Transition
                </label>
                <select
                  id="transition-select"
                  value={project.transitionStyle}
                  onChange={(e) =>
                    onUpdateProject({ transitionStyle: e.target.value as TransitionStyle })
                  }
                  className="min-h-[40px] rounded-xl bg-[#161030] border border-violet-400/25 px-3 text-xs text-white"
                >
                  <option value="fade">Smooth Crossfade</option>
                  <option value="cut">Crisp Hard Cut</option>
                  <option value="slide">Dynamic Slide</option>
                  <option value="zoom">Zoom Transition</option>
                </select>
              </div>
              <p className="text-xs text-violet-300/80 font-mono-tabular">
                9:16 Vertical · {project.resolution} · {project.fps} FPS
              </p>
            </div>
          )}
        </div>

        {/* Bottom Twin Action Bar matching Reference Screen 9: Preview | Export Video → */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={() => {
              lastAudioUrlRef.current = '';
              setIsPlaying((p) => !p);
            }}
            className="min-h-[50px] px-6 py-3 rounded-full bg-[#1C153A] border border-violet-400/35 hover:bg-violet-500/20 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors"
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{isPlaying ? 'Pause Preview' : 'Preview'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onUpdateProject({ currentStep: 'export' });
              onGoToExport();
            }}
            className="studio-gradient-btn min-h-[50px] px-6 py-3 rounded-full text-sm font-semibold text-white inline-flex items-center justify-center gap-2"
          >
            <span>Export Video</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

interface ExportScreenProps {
  project: StudioProject;
  renderJob: RenderJobStatus | null;
  onStartRender: () => void;
  onBackToEditor: () => void;
  onOpenProjects?: () => void;
}

export const ExportDownloadScreen: React.FC<ExportScreenProps> = ({
  project,
  renderJob,
  onStartRender,
  onBackToEditor,
  onOpenProjects,
}) => {
  const [shareNote, setShareNote] = useState<string | null>(null);
  const outputUrl = resolveStoredMediaUrl(renderJob?.outputUrl || project.lastExportUrl);
  const srtUrl = resolveStoredMediaUrl(renderJob?.srtUrl);
  const isRendering = Boolean(
    renderJob && renderJob.stage !== 'completed' && renderJob.stage !== 'failed'
  );

  const handleShare = async () => {
    if (!outputUrl) return;
    const absoluteUrl = new URL(outputUrl, window.location.origin).toString();
    if (navigator.share) {
      try {
        await navigator.share({
          title: project.title,
          text: `Watch "${project.title}" made with Julie Ai`,
          url: absoluteUrl,
        });
        return;
      } catch {
        // user dismissed native share sheet
      }
    }
    try {
      await navigator.clipboard.writeText(absoluteUrl);
      setShareNote('MP4 link copied to clipboard for sharing.');
    } catch {
      setShareNote('Download the MP4 below and upload directly to YouTube Shorts or Reels.');
    }
  };

  return (
    <div className="max-w-lg mx-auto">
      {/* Centered Export Success Card matching Reference Screen 10 */}
      <div className="rounded-3xl studio-card p-6 sm:p-8 space-y-6 text-center">
        {/* Top Glowing Cyan-Green Check Badge */}
        <div className="flex flex-col items-center gap-2.5">
          <div
            className={`w-16 h-16 rounded-full flex items-center justify-center shadow-lg ${
              renderJob?.stage === 'failed'
                ? 'bg-rose-500/20 border-2 border-rose-400 text-rose-300'
                : isRendering
                  ? 'bg-violet-600/30 border-2 border-cyan-400 text-cyan-300'
                  : 'bg-gradient-to-br from-cyan-400 to-emerald-400 text-[#090517] shadow-cyan-500/40'
            }`}
          >
            {renderJob?.stage === 'failed' ? (
              <AlertTriangle className="w-8 h-8" />
            ) : isRendering ? (
              <Loader2 className="w-8 h-8 animate-spin" />
            ) : (
              <Check className="w-9 h-9 stroke-[3]" />
            )}
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            {isRendering
              ? 'Encoding Your Video...'
              : renderJob?.stage === 'failed'
                ? 'Export Needs Retry'
                : 'Your Video is Ready!'}
          </h1>
          <p className="text-xs sm:text-sm text-violet-200/80">
            {isRendering
              ? renderJob?.message || 'Assembling 9:16 MP4 with FFmpeg...'
              : outputUrl
                ? `${project.title} · Ready to Save to Gallery & Share`
                : 'Click Render MP4 below to assemble your final video file.'}
          </p>
        </div>

        {/* Rounded Video Preview Frame with 1080P badge matching Reference Screen 10 */}
        <div className="relative mx-auto w-full max-w-[300px] aspect-[9/14] rounded-2xl overflow-hidden bg-[#090517] border border-violet-400/30 shadow-xl shadow-purple-950/60 flex items-center justify-center">
          {outputUrl && renderJob?.stage !== 'failed' ? (
            <>
              <video
                data-testid="exported-mp4-player"
                src={outputUrl}
                poster={project.scenes[0]?.imageUrl || project.thumbnailUrl || undefined}
                preload="metadata"
                controls
                playsInline
                className="w-full h-full object-cover"
              />
              <span className="pointer-events-none absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-black/75 border border-white/15 text-[11px] font-bold font-mono-tabular text-white uppercase">
                {project.resolution}
              </span>
            </>
          ) : (
            <div className="p-6 text-center space-y-2.5">
              {isRendering ? (
                <>
                  <Loader2 className="w-8 h-8 text-cyan-400 animate-spin mx-auto" />
                  <p className="text-xs text-violet-200">{renderJob?.message}</p>
                  <p className="text-xl font-bold font-mono-tabular text-white">
                    {renderJob?.progress}%
                  </p>
                </>
              ) : (
                <>
                  <Film className="w-8 h-8 text-violet-400 mx-auto" />
                  <p className="text-xs text-violet-300/75">
                    Tap Start FFmpeg MP4 Render below.
                  </p>
                </>
              )}
            </div>
          )}
        </div>

        {/* Progress Bar when encoding or finished stats */}
        {renderJob && (
          <div className="rounded-2xl studio-card-inner p-3.5 text-left space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white capitalize">
                {renderJob.stage.replace(/_/g, ' ')}
              </span>
              <span className="font-mono-tabular text-cyan-300 font-semibold">
                {renderJob.progress}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#090517] overflow-hidden">
              <div
                className="h-full studio-gradient-btn transition-all duration-300"
                style={{ width: `${renderJob.progress}%` }}
              />
            </div>
            {renderJob.fileSizeBytes && (
              <p className="text-[11px] text-violet-300/75 font-mono-tabular">
                H.264 / AAC MP4 · {(renderJob.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB ·{' '}
                {renderJob.durationSec}s · {project.fps} FPS
              </p>
            )}
            {renderJob.error && <p className="text-xs text-rose-300">{renderJob.error}</p>}
          </div>
        )}

        {/* Twin Pill Action Buttons matching Reference Screen 10: Download (Blue) | Share (Dark) */}
        <div className="space-y-3">
          {outputUrl ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <a
                  href={`${outputUrl}?download=1`}
                  download={`${project.title.replace(/[^a-z0-9]+/gi, '_').toLowerCase()}.mp4`}
                  className="min-h-[48px] rounded-full studio-blue-btn text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  <span>Download MP4</span>
                </a>

                <button
                  type="button"
                  onClick={handleShare}
                  className="min-h-[48px] rounded-full bg-[#1C153A] border border-violet-400/35 hover:bg-violet-500/20 text-sm font-semibold text-white inline-flex items-center justify-center gap-2"
                >
                  <Share2 className="w-4 h-4 text-cyan-300" />
                  <span>Share</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {srtUrl && (
                  <a
                    href={`${srtUrl}?download=1`}
                    download={`${project.title.replace(/[^a-z0-9]+/gi, '_').toLowerCase()}.srt`}
                    className="min-h-[44px] rounded-full bg-[#0D0922] border border-violet-400/25 hover:border-cyan-400/50 text-xs font-semibold text-violet-100 inline-flex items-center justify-center gap-2"
                  >
                    <FileText className="w-4 h-4 text-fuchsia-300" />
                    <span>Download SRT Subtitles</span>
                  </a>
                )}
                {onOpenProjects && (
                  <button
                    type="button"
                    onClick={onOpenProjects}
                    className="min-h-[44px] rounded-full bg-[#0D0922] border border-violet-400/25 hover:border-cyan-400/50 text-xs font-semibold text-violet-100 inline-flex items-center justify-center gap-2"
                  >
                    <FolderOpen className="w-4 h-4 text-cyan-300" />
                    <span>View in Projects</span>
                  </button>
                )}
              </div>
            </>
          ) : null}

          <button
            type="button"
            onClick={onStartRender}
            disabled={isRendering}
            className="w-full min-h-[46px] rounded-full border border-fuchsia-400/35 bg-fuchsia-500/15 hover:bg-fuchsia-500/25 text-xs sm:text-sm font-semibold text-fuchsia-100 inline-flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{outputUrl ? 'Re-render MP4 with Latest Edits' : 'Start FFmpeg MP4 Render'}</span>
          </button>
        </div>

        {shareNote && <p className="text-xs text-emerald-300">{shareNote}</p>}

        <div className="pt-2 border-t border-violet-400/15">
          <button
            type="button"
            onClick={onBackToEditor}
            className="min-h-[40px] text-xs font-semibold text-violet-300 hover:text-white inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Video Editor</span>
          </button>
        </div>
      </div>
    </div>
  );
};
