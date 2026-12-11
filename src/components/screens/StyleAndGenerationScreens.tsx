import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Loader2,
  Play,
  RefreshCw,
  Server,
  Settings,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type {
  StudioProject,
  TargetPlatform,
  VideoResolution,
  VisualStyleId,
} from '../../types/studio';
import {
  getBackendBaseUrl,
  setBackendBaseUrl,
  studioApi,
  testBackendConnection,
} from '../../lib/apiClient';
import { isBackendConnectionError } from '../../utils/apiUrlLogic';
import {
  estimateGenerationCredits,
  getStyleMeta,
  MUSIC_TRACKS,
  VOICE_OPTIONS,
} from '../../utils/studioLogic';

const STYLE_IDS: VisualStyleId[] = ['3d_animated', 'cinematic', 'anime', 'illustration', 'cartoon'];

interface StyleSelectionProps {
  project: StudioProject;
  creditsRemaining: number;
  onUpdateProject: (patch: Partial<StudioProject>) => void;
  onBack: () => void;
  onStartGeneration: () => void;
}

export const StyleSelectionScreen: React.FC<StyleSelectionProps> = ({
  project,
  creditsRemaining,
  onUpdateProject,
  onBack,
  onStartGeneration,
}) => {
  const [testingVoice, setTestingVoice] = useState(false);
  const [sampleAudioUrl, setSampleAudioUrl] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [targetDurationBand, setTargetDurationBand] = useState<'15_30' | '30_60' | '60_90'>('30_60');

  const estimatedCredits = estimateGenerationCredits({
    sceneCount: Math.max(4, project.scenes.length || 4),
    resolution: project.resolution,
  });

  const handleTestVoice = async () => {
    setTestingVoice(true);
    setVoiceError(null);
    try {
      const sampleText =
        project.language === 'hi'
          ? 'नमस्ते, मैं Julie Ai का आपका कहानी वाचक हूँ।'
          : 'Welcome to Julie Ai. Your vertical story is ready to come alive.';
      const res = await studioApi.generateVoiceover({
        text: sampleText,
        language: project.language,
        voiceName: project.voiceName,
      });
      setSampleAudioUrl(res.audioUrl);
    } catch (err) {
      setVoiceError(err instanceof Error ? err.message : 'Voice preview failed.');
    } finally {
      setTestingVoice(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header matching Reference Screen 6: Choose Video Style */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Character Upload"
          className="w-10 h-10 rounded-full studio-card flex items-center justify-center text-violet-200 hover:text-white shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <p className="text-xs font-semibold text-fuchsia-300">Step 3 of 5</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Choose Video Style
          </h1>
        </div>
      </div>

      {/* Visual Style Grid with Purple Active Ring & Checkmark matching Reference Screen 6 */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {STYLE_IDS.map((styleId) => {
          const meta = getStyleMeta(styleId);
          const active = project.visualStyle === styleId;
          return (
            <button
              key={styleId}
              type="button"
              onClick={() =>
                onUpdateProject({
                  visualStyle: styleId,
                  thumbnailUrl: meta.previewImage,
                })
              }
              aria-pressed={active}
              className={`relative text-left rounded-2xl overflow-hidden bg-[#150F2E] border-2 transition-all ${
                active
                  ? 'border-fuchsia-400 shadow-lg shadow-purple-700/40 scale-[1.01]'
                  : 'border-violet-400/20 hover:border-violet-300/45'
              }`}
            >
              <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#0D0922]">
                <img
                  src={meta.previewImage}
                  alt={`${meta.name} preview`}
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover ${
                    styleId === 'illustration' ? 'scale-[1.06]' : ''
                  }`}
                />
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-gradient-to-br from-fuchsia-500 to-violet-600 text-white flex items-center justify-center shadow-md"
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </span>
                )}
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent p-3 text-center">
                  <p className="text-xs sm:text-sm font-bold text-white">{meta.name}</p>
                </div>
              </div>
            </button>
          );
        })}
      </section>

      {/* Duration, Format & AI Voiceover Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-3xl studio-card p-5 space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="video-duration-band"
              className="text-xs font-semibold text-violet-200 inline-flex items-center gap-1.5"
            >
              <Clock className="w-3.5 h-3.5 text-cyan-300" />
              <span>Video Duration</span>
            </label>
            <select
              id="video-duration-band"
              value={targetDurationBand}
              onChange={(e) => setTargetDurationBand(e.target.value as '15_30' | '30_60' | '60_90')}
              className="w-full min-h-[44px] rounded-2xl bg-[#0D0922] border border-violet-400/25 px-4 text-sm text-white focus:outline-none focus:border-fuchsia-400"
            >
              <option value="15_30">15 – 30 sec (Fast Hook)</option>
              <option value="30_60">30 – 60 sec (Standard Short)</option>
              <option value="60_90">60 – 90 sec (Full Story Reel)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-violet-200">Target 9:16 Platform</span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'youtube_shorts', label: 'YT Shorts' },
                  { id: 'instagram_reels', label: 'IG Reels' },
                  { id: 'facebook_reels', label: 'FB Reels' },
                ] as Array<{ id: TargetPlatform; label: string }>
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onUpdateProject({ platform: p.id })}
                  className={`min-h-[40px] px-2.5 py-2 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap ${
                    project.platform === p.id
                      ? 'bg-violet-600 border-fuchsia-400 text-white'
                      : 'bg-[#0D0922] border-violet-400/20 text-violet-200 hover:border-violet-300/45'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <span className="block text-xs text-violet-300/80">Quality</span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#0D0922] border border-violet-400/20">
                {(['720p', '1080p'] as VideoResolution[]).map((res) => (
                  <button
                    key={res}
                    type="button"
                    onClick={() => onUpdateProject({ resolution: res })}
                    className={`min-h-[36px] rounded-full text-xs font-semibold font-mono-tabular ${
                      project.resolution === res
                        ? 'bg-violet-600 text-white'
                        : 'text-violet-300/70 hover:text-white'
                    }`}
                  >
                    {res}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs text-violet-300/80">Frame Rate</span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#0D0922] border border-violet-400/20">
                {[24, 30].map((fps) => (
                  <button
                    key={fps}
                    type="button"
                    onClick={() => onUpdateProject({ fps })}
                    className={`min-h-[36px] rounded-full text-xs font-semibold font-mono-tabular ${
                      project.fps === fps
                        ? 'bg-violet-600 text-white'
                        : 'text-violet-300/70 hover:text-white'
                    }`}
                  >
                    {fps} FPS
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-violet-400/15">
            <label htmlFor="music-select" className="block text-xs text-violet-300/80">
              Background Music Track
            </label>
            <select
              id="music-select"
              value={project.musicTrack}
              onChange={(e) => onUpdateProject({ musicTrack: e.target.value })}
              className="w-full min-h-[42px] rounded-2xl bg-[#0D0922] border border-violet-400/22 px-3.5 text-xs sm:text-sm text-white"
            >
              {MUSIC_TRACKS.map((track) => (
                <option key={track.id} value={track.id}>
                  {track.name} — {track.mood}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* AI Voiceover Settings */}
        <section className="rounded-3xl studio-card p-5 space-y-4">
          <h2 className="text-sm font-bold text-white">AI Voiceover & Narration</h2>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <span className="block text-xs text-violet-300/80">Language</span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#0D0922] border border-violet-400/20">
                <button
                  type="button"
                  onClick={() => onUpdateProject({ language: 'en' })}
                  className={`min-h-[36px] rounded-full text-xs font-semibold ${
                    project.language === 'en'
                      ? 'bg-violet-600 text-white'
                      : 'text-violet-300/70 hover:text-white'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateProject({ language: 'hi' })}
                  className={`min-h-[36px] rounded-full text-xs font-semibold ${
                    project.language === 'hi'
                      ? 'bg-violet-600 text-white'
                      : 'text-violet-300/70 hover:text-white'
                  }`}
                >
                  हिन्दी
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs text-violet-300/80">Voice Gender</span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#0D0922] border border-violet-400/20">
                {(['female', 'male'] as const).map((gender) => (
                  <button
                    key={gender}
                    type="button"
                    onClick={() => {
                      const matching = VOICE_OPTIONS.find((v) => v.gender === gender);
                      onUpdateProject({
                        voiceGender: gender,
                        voiceName: matching ? matching.id : project.voiceName,
                      });
                    }}
                    className={`min-h-[36px] rounded-full text-xs font-semibold capitalize ${
                      project.voiceGender === gender
                        ? 'bg-violet-600 text-white'
                        : 'text-violet-300/70 hover:text-white'
                    }`}
                  >
                    {gender}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="voice-persona" className="block text-xs text-violet-300/80">
              Narrator Voice (Gemini 3.8 TTS)
            </label>
            <select
              id="voice-persona"
              value={project.voiceName}
              onChange={(e) => {
                const chosen = VOICE_OPTIONS.find((v) => v.id === e.target.value);
                onUpdateProject({
                  voiceName: e.target.value,
                  voiceGender: chosen ? chosen.gender : project.voiceGender,
                });
              }}
              className="w-full min-h-[42px] rounded-2xl bg-[#0D0922] border border-violet-400/22 px-3.5 text-sm text-white"
            >
              {VOICE_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="narration-speed" className="text-violet-300/80">
                Narration Speed
              </label>
              <span className="font-mono-tabular text-cyan-300 font-semibold">
                {project.narrationSpeed.toFixed(2)}x
              </span>
            </div>
            <input
              id="narration-speed"
              type="range"
              min={0.75}
              max={1.35}
              step={0.05}
              value={project.narrationSpeed}
              onChange={(e) => onUpdateProject({ narrationSpeed: Number(e.target.value) })}
              className="w-full accent-fuchsia-500"
            />
          </div>

          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={handleTestVoice}
              disabled={testingVoice}
              className="min-h-[40px] px-4 py-2 rounded-full border border-violet-400/30 bg-[#0D0922] hover:bg-violet-500/15 text-xs font-semibold text-white inline-flex items-center gap-2 disabled:opacity-60"
            >
              {testingVoice ? (
                <Loader2 className="w-4 h-4 animate-spin text-cyan-300" />
              ) : (
                <Volume2 className="w-4 h-4 text-fuchsia-300" />
              )}
              <span>{testingVoice ? 'Synthesizing Sample...' : 'Preview AI Voice'}</span>
            </button>
            {voiceError && <p className="text-xs text-rose-300">{voiceError}</p>}
            {sampleAudioUrl && (
              <audio controls src={sampleAudioUrl} className="w-full h-10 mt-1" />
            )}
          </div>
        </section>
      </div>

      {/* Cost Bar & Glowing Pill Next CTA matching Reference Screen 6 */}
      <div className="rounded-3xl studio-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-white font-mono-tabular">
            Estimated Cost: {estimatedCredits} credits
          </span>
          <span className="text-violet-300 font-mono-tabular">
            Balance: {creditsRemaining} credits
          </span>
        </div>
        <button
          type="button"
          onClick={onStartGeneration}
          className="w-full studio-gradient-btn min-h-[52px] px-6 py-3 rounded-full text-sm sm:text-base font-semibold text-white inline-flex items-center justify-center gap-2"
        >
          <Sparkles className="w-4 h-4" />
          <span>Next: Generate Video Storyboard</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export interface GenerationStageItem {
  id: string;
  label: string;
  status: 'pending' | 'running' | 'done' | 'warning' | 'failed';
  detail: string;
}

interface GenerationProgressProps {
  project: StudioProject;
  stages: GenerationStageItem[];
  progressPercent: number;
  errorMessage: string | null;
  isRunning: boolean;
  onRetry: () => void;
  onContinueToScenes: () => void;
  onOpenSettings?: () => void;
}

export const GenerationProgressScreen: React.FC<GenerationProgressProps> = ({
  project,
  stages,
  progressPercent,
  errorMessage,
  isRunning,
  onRetry,
  onContinueToScenes,
  onOpenSettings,
}) => {
  const pct = Math.round(progressPercent);
  const [serverUrlInput, setServerUrlInput] = useState(() => getBackendBaseUrl());
  const [connectingServer, setConnectingServer] = useState(false);
  const [connectFeedback, setConnectFeedback] = useState<{
    tone: 'error' | 'warning' | 'success';
    text: string;
  } | null>(null);

  const hasFatalError = !isRunning && Boolean(errorMessage) && project.scenes.length === 0;
  const needsBackendSetup = hasFatalError && isBackendConnectionError(errorMessage);

  const headingText = isRunning
    ? 'Creating Your Video...'
    : hasFatalError
      ? needsBackendSetup
        ? 'Connect Cloud Server'
        : 'Generation Failed'
      : 'Storyboard Ready!';

  const subtitleText = isRunning
    ? 'Sit back and relax! Our AI is working hard for you.'
    : hasFatalError
      ? needsBackendSetup
        ? 'Paste your deployed Julie Ai Google Cloud Run URL once to enable AI generation and MP4 export.'
        : 'Review the issue below, fix the input or server configuration, and retry.'
      : 'Your vertical scenes and AI voiceovers are ready to preview.';

  const handleConnectAndRetry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (connectingServer) return;
    const trimmed = serverUrlInput.trim();
    if (!trimmed) {
      setConnectFeedback({
        tone: 'error',
        text: 'Paste your deployed Julie Ai Google Cloud Run URL (for example: https://your-service.asia-east1.run.app).',
      });
      return;
    }

    setConnectingServer(true);
    setConnectFeedback(null);
    const check = await testBackendConnection(trimmed);
    setConnectingServer(false);

    if (!check.ok) {
      setConnectFeedback({
        tone: 'error',
        text: check.error || 'Could not reach that Julie Ai backend server.',
      });
      return;
    }

    setBackendBaseUrl(check.url);
    setServerUrlInput(check.url);

    if (!check.geminiConfigured) {
      setConnectFeedback({
        tone: 'warning',
        text: 'Connected to your server, but GEMINI_API_KEY is not set in Cloud Run environment variables yet. Add GEMINI_API_KEY in Cloud Run -> Edit & Deploy -> Variables, then tap Retry.',
      });
      return;
    }

    setConnectFeedback({
      tone: 'success',
      text: 'Connected to Julie Ai Cloud Server! Starting generation...',
    });
    onRetry();
  };

  return (
    <div className="max-w-xl mx-auto">
      {/* Centered Cosmic Progress Card matching Reference Screen 7 */}
      <div className="rounded-3xl studio-card p-6 sm:p-8 space-y-6 relative overflow-hidden">
        <div className="text-center space-y-2">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white inline-flex items-center justify-center gap-2">
            <span>{headingText}</span>
            {hasFatalError ? (
              <AlertTriangle className="w-6 h-6 text-rose-400 shrink-0" />
            ) : (
              <Sparkles className="w-6 h-6 text-amber-300 shrink-0" />
            )}
          </h1>
          <p className="text-sm text-violet-200/80">{subtitleText}</p>
        </div>

        {/* Inline Cloud Backend Quick-Connect placed above the fold on mobile when APK backend URL is missing/unreachable */}
        {needsBackendSetup && (
          <form
            onSubmit={handleConnectAndRetry}
            className="rounded-2xl studio-card-inner border border-cyan-400/35 p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-cyan-200">
              <Server className="w-4 h-4 text-cyan-300 shrink-0" />
              <span>Quick Connect: Julie Ai Cloud Run Server</span>
            </div>
            <p className="text-xs text-violet-300/80 leading-relaxed">
              Copy your service URL from Google Cloud Run (with{' '}
              <span className="font-mono-tabular text-violet-100">GEMINI_API_KEY</span> set in
              Variables) and connect below:
            </p>
            <div className="space-y-2.5">
              <label htmlFor="quick-backend-url" className="sr-only">
                Julie Ai Cloud Run Server URL
              </label>
              <input
                id="quick-backend-url"
                type="url"
                value={serverUrlInput}
                onChange={(e) => {
                  setServerUrlInput(e.target.value);
                  if (connectFeedback) setConnectFeedback(null);
                }}
                placeholder="https://ai-shorts-studio-7529-xxxx.asia-east1.run.app"
                className="w-full min-h-[44px] rounded-xl bg-[#090517] border border-violet-400/30 px-3.5 text-xs text-white placeholder:text-violet-300/45 focus:outline-none focus:border-cyan-400"
              />
              {connectFeedback && (
                <p
                  className={`text-xs leading-relaxed ${
                    connectFeedback.tone === 'error'
                      ? 'text-rose-300'
                      : connectFeedback.tone === 'warning'
                        ? 'text-amber-300'
                        : 'text-emerald-300'
                  }`}
                >
                  {connectFeedback.text}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  disabled={connectingServer}
                  className="flex-1 studio-gradient-btn min-h-[44px] px-4 py-2 rounded-full text-xs sm:text-sm font-semibold text-white inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {connectingServer ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4" />
                  )}
                  <span>{connectingServer ? 'Testing Connection...' : 'Connect & Retry'}</span>
                </button>
                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="min-h-[44px] px-4 py-2 rounded-full border border-violet-400/30 text-xs font-semibold text-violet-100 hover:bg-white/5 inline-flex items-center gap-1.5"
                  >
                    <Settings className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Settings</span>
                  </button>
                )}
              </div>
            </div>
          </form>
        )}

        {/* Clean Step Checklist matching Reference Screen 7 */}
        <ol className="space-y-4">
          {stages.map((stage) => (
            <li key={stage.id} className="flex items-start gap-3.5">
              <div className="mt-0.5 shrink-0">
                {stage.status === 'done' && (
                  <span
                    aria-label="Completed"
                    className="w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-md shadow-emerald-900/50"
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                  </span>
                )}
                {stage.status === 'running' && (
                  <span
                    aria-label="In progress"
                    className="w-7 h-7 rounded-full border-[3px] border-violet-500/30 border-t-cyan-400 border-r-fuchsia-400 animate-spin block"
                  />
                )}
                {stage.status === 'warning' && (
                  <span
                    aria-label="Notice"
                    className="w-7 h-7 rounded-full bg-amber-500/20 border border-amber-400 text-amber-300 flex items-center justify-center"
                  >
                    <AlertTriangle className="w-4 h-4" />
                  </span>
                )}
                {stage.status === 'failed' && (
                  <span
                    aria-label="Failed"
                    className="w-7 h-7 rounded-full bg-rose-500/20 border border-rose-400 text-rose-300 flex items-center justify-center"
                  >
                    <AlertTriangle className="w-4 h-4" />
                  </span>
                )}
                {stage.status === 'pending' && (
                  <span
                    aria-label="Pending"
                    className="w-7 h-7 rounded-full border-2 border-violet-400/35 bg-[#0D0922] block"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className={`text-sm font-semibold ${
                    stage.status === 'pending' ? 'text-violet-300/60' : 'text-white'
                  }`}
                >
                  {stage.label}{' '}
                  {stage.status === 'running' && (
                    <span className="text-emerald-400 font-mono-tabular ml-1">({pct}%)</span>
                  )}
                </p>
                <p className="text-xs text-violet-300/70 mt-0.5 leading-relaxed">{stage.detail}</p>
              </div>
            </li>
          ))}
        </ol>

        {/* Bottom Progress Bar + Cute AI Bot Graphic matching Reference Screen 7 */}
        <div className="space-y-3 pt-2">
          <div className="flex items-end justify-between gap-4">
            <div className="flex-1 space-y-2">
              <div className="h-3 w-full rounded-full bg-[#0D0922] border border-violet-400/20 overflow-hidden">
                <div
                  className="h-full studio-gradient-btn rounded-full transition-all duration-300"
                  style={{ width: `${Math.max(8, Math.min(100, pct))}%` }}
                />
              </div>
              <p className="text-xs font-mono-tabular text-violet-200 font-semibold text-right">
                {pct}%
              </p>
            </div>
            {/* Friendly AI Assistant SVG matching bottom-right bot */}
            <svg viewBox="0 0 64 64" className="w-14 h-14 shrink-0" aria-hidden="true">
              <rect x="14" y="14" width="36" height="28" rx="12" fill="#2A1D54" stroke="#A78BFA" strokeWidth="2.5" />
              <rect x="20" y="21" width="24" height="14" rx="6" fill="#0B0720" />
              <circle cx="27" cy="28" r="3" fill="#22D3EE" />
              <circle cx="37" cy="28" r="3" fill="#22D3EE" />
              <line x1="32" y1="14" x2="32" y2="7" stroke="#E879F9" strokeWidth="2.5" strokeLinecap="round" />
              <circle cx="32" cy="6" r="3" fill="#FDE047" />
              <rect x="18" y="45" width="28" height="10" rx="5" fill="#4C1D95" />
            </svg>
          </div>
        </div>

        {errorMessage && !needsBackendSetup && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-400/35 bg-rose-500/12 p-4 text-xs text-rose-100 leading-relaxed"
          >
            {errorMessage}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-violet-400/15">
          <button
            type="button"
            onClick={onRetry}
            disabled={isRunning}
            className="min-h-[44px] px-4 py-2 rounded-full border border-violet-400/30 text-xs sm:text-sm font-semibold text-violet-100 hover:bg-white/5 inline-flex items-center gap-2 disabled:opacity-50"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Retry</span>
          </button>

          <button
            type="button"
            onClick={onContinueToScenes}
            disabled={isRunning || project.scenes.length === 0}
            className="studio-gradient-btn min-h-[48px] px-6 py-2.5 rounded-full text-sm font-semibold text-white inline-flex items-center gap-2 disabled:opacity-50"
          >
            <Play className="w-4 h-4" />
            <span>Preview Scenes</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
