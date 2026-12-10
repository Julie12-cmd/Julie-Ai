import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Film,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import type { SceneItem, StudioProject } from '../../types/studio';
import { studioApi, StudioApiError } from '../../lib/apiClient';
import { getStyleMeta } from '../../utils/studioLogic';

interface SceneEditorProps {
  project: StudioProject;
  onUpdateProject: (patch: Partial<StudioProject>) => void;
  onBack: () => void;
  onNext: () => void;
  onLogEvent: (
    stage: string,
    provider: string,
    status: 'success' | 'failed' | 'billing_required',
    durationMs: number,
    error?: string
  ) => void;
}

export const SceneEditorScreen: React.FC<SceneEditorProps> = ({
  project,
  onUpdateProject,
  onBack,
  onNext,
  onLogEvent,
}) => {
  const [selectedId, setSelectedId] = useState<string>(project.scenes[0]?.id || '');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'info' | 'warning' | 'error';
    text: string;
  } | null>(null);
  const [showInspector, setShowInspector] = useState(true);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const inspectorRef = useRef<HTMLElement>(null);

  const selectedScene =
    project.scenes.find((s) => s.id === selectedId) || project.scenes[0] || null;
  const selectedIndex = project.scenes.findIndex((s) => s.id === selectedScene?.id);
  const styleMeta = getStyleMeta(project.visualStyle);

  const updateScene = (sceneId: string, patch: Partial<SceneItem>) => {
    onUpdateProject({
      scenes: project.scenes.map((s) => (s.id === sceneId ? { ...s, ...patch } : s)),
    });
  };

  const addScene = () => {
    const newScene: SceneItem = {
      id: `scene_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      projectId: project.id,
      ownerId: project.ownerId,
      order: project.scenes.length,
      title: `Scene ${project.scenes.length + 1}`,
      narration: '',
      dialogue: '',
      visualPrompt: `${styleMeta.promptDirective}, vertical 9:16 shot`,
      cameraMotion: 'zoom_in',
      durationSec: 4,
      imageUrl: styleMeta.previewImage,
      status: 'ready',
    };
    onUpdateProject({
      scenes: [...project.scenes, newScene],
      sceneCount: project.scenes.length + 1,
    });
    setSelectedId(newScene.id);
    setShowInspector(true);
  };

  const deleteScene = (sceneId: string) => {
    if (project.scenes.length <= 1) return;
    const nextScenes = project.scenes
      .filter((s) => s.id !== sceneId)
      .map((s, idx) => ({ ...s, order: idx }));
    onUpdateProject({ scenes: nextScenes, sceneCount: nextScenes.length });
    setSelectedId(nextScenes[0]?.id || '');
  };

  const moveScene = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= project.scenes.length) return;
    const copy = [...project.scenes];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    onUpdateProject({ scenes: copy.map((s, idx) => ({ ...s, order: idx })) });
  };

  const handleRegenerateVoice = async (scene: SceneItem) => {
    const text = [scene.narration, scene.dialogue].filter(Boolean).join(' ').trim();
    if (!text) {
      setFeedback({ type: 'error', text: 'Write narration or dialogue before generating voiceover.' });
      return;
    }
    setBusyAction('voice');
    setFeedback(null);
    const start = Date.now();
    try {
      const res = await studioApi.generateVoiceover({
        text,
        language: project.language,
        voiceName: project.voiceName,
      });
      updateScene(scene.id, { audioUrl: res.audioUrl, status: 'ready', errorMessage: '' });
      setFeedback({ type: 'info', text: `Voiceover regenerated with ${res.provider}.` });
      onLogEvent('scene_tts', res.provider, 'success', res.durationMs);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Voiceover generation failed.';
      setFeedback({ type: 'error', text: msg });
      onLogEvent('scene_tts', 'gemini-3.8-flash-lite-tts', 'failed', Date.now() - start, msg);
    } finally {
      setBusyAction(null);
    }
  };

  const handleRegenerateImage = async (scene: SceneItem) => {
    setBusyAction('image');
    setFeedback(null);
    const start = Date.now();
    try {
      const res = await studioApi.generateSceneImage({
        visualPrompt: scene.visualPrompt,
        styleDirective: styleMeta.promptDirective,
        characterImageUrls: project.characters.map((c) => c.imageUrl).filter(Boolean),
      });
      updateScene(scene.id, { imageUrl: res.imageUrl, status: 'ready', errorMessage: '' });
      setFeedback({ type: 'info', text: `New 9:16 frame generated with ${res.provider}.` });
      onLogEvent('scene_image', res.provider, 'success', res.durationMs);
    } catch (err) {
      if (err instanceof StudioApiError && err.requiresBilling) {
        setFeedback({
          type: 'warning',
          text: 'Optional AI image model is not enabled on this server. Use Upload Frame or continue with the current style artwork.',
        });
        onLogEvent(
          'scene_image',
          'gemini-3.1-flash-lite-image',
          'billing_required',
          Date.now() - start,
          err.message
        );
      } else {
        const msg = err instanceof Error ? err.message : 'Scene image generation failed.';
        setFeedback({ type: 'error', text: msg });
        onLogEvent('scene_image', 'gemini-3.1-flash-lite-image', 'failed', Date.now() - start, msg);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerateOmniVideo = async (scene: SceneItem) => {
    setBusyAction('video');
    setFeedback(null);
    const start = Date.now();
    try {
      const res = await studioApi.generateSceneVideo({
        imageUrl: scene.imageUrl || styleMeta.previewImage,
        motionPrompt: scene.visualPrompt,
        resolution: project.resolution,
        durationSec: scene.durationSec,
      });
      updateScene(scene.id, { videoUrl: res.videoUrl, status: 'ready', errorMessage: '' });
      setFeedback({ type: 'info', text: `Animated 9:16 video clip generated via ${res.provider}.` });
      onLogEvent('scene_video', res.provider, 'success', res.durationMs);
    } catch (err) {
      if (err instanceof StudioApiError && err.requiresBilling) {
        setFeedback({
          type: 'warning',
          text: 'Optional AI clip model is not enabled on this server. FFmpeg 30fps Ken Burns motion animation will animate this frame automatically during MP4 export.',
        });
        onLogEvent(
          'scene_video',
          'gemini-omni-1.2-flash',
          'billing_required',
          Date.now() - start,
          err.message
        );
      } else {
        const msg = err instanceof Error ? err.message : 'Video clip generation failed.';
        setFeedback({ type: 'error', text: msg });
        onLogEvent('scene_video', 'gemini-omni-1.2-flash', 'failed', Date.now() - start, msg);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleUploadCustomFrame = async (file: File | undefined) => {
    if (!file || !selectedScene) return;
    setBusyAction('upload');
    setFeedback(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read image'));
        reader.readAsDataURL(file);
      });
      const res = await studioApi.uploadImage(dataUrl);
      updateScene(selectedScene.id, { imageUrl: res.url, videoUrl: '', status: 'ready' });
      setFeedback({ type: 'info', text: 'Custom scene image uploaded and applied.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err instanceof Error ? err.message : 'Upload failed.' });
    } finally {
      setBusyAction(null);
      if (uploadInputRef.current) uploadInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {/* Screen 8 Header matching Reference: Preview Scenes */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Video Style"
            className="w-10 h-10 rounded-full studio-card flex items-center justify-center text-violet-200 hover:text-white shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <p className="text-xs font-semibold text-fuchsia-300">Step 4 of 5</p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Preview Scenes
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={addScene}
            className="min-h-[42px] px-4 py-2 rounded-full studio-card hover:border-fuchsia-400/45 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-4 h-4 text-cyan-300" />
            <span>Add Scene</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onUpdateProject({ currentStep: 'editor', status: 'ready' });
              onNext();
            }}
            className="studio-gradient-btn min-h-[44px] px-6 py-2 rounded-full text-sm font-semibold text-white inline-flex items-center gap-2 whitespace-nowrap"
          >
            <span>Next</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`rounded-2xl border p-4 text-xs leading-relaxed flex items-start gap-2.5 ${
            feedback.type === 'error'
              ? 'border-rose-400/35 bg-rose-500/12 text-rose-100'
              : feedback.type === 'warning'
                ? 'border-amber-400/35 bg-amber-500/12 text-amber-100'
                : 'border-emerald-400/35 bg-emerald-500/12 text-emerald-100'
          }`}
        >
          {feedback.type !== 'info' && <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {selectedScene && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Hero Scene Preview + Horizontal Filmstrip + Regenerate / Edit Scene buttons matching Reference Screen 8 */}
          <div className="lg:col-span-5 rounded-3xl studio-card p-5 space-y-4">
            <div className="relative aspect-[4/5] sm:aspect-[9/14] w-full max-w-[340px] mx-auto rounded-2xl overflow-hidden bg-[#0D0922] border border-violet-400/30 shadow-xl shadow-purple-950/60">
              {selectedScene.videoUrl ? (
                <video
                  src={selectedScene.videoUrl}
                  controls
                  loop
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={selectedScene.imageUrl || styleMeta.previewImage}
                  alt={selectedScene.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent p-3.5">
                <p className="text-xs font-bold text-white truncate">
                  Scene {selectedIndex + 1}: {selectedScene.title}
                </p>
                <p className="text-[11px] text-violet-200/85 line-clamp-2 mt-0.5">
                  {selectedScene.narration}
                </p>
              </div>
            </div>

            {/* Horizontal Thumbnail Strip matching Reference Screen 8 */}
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
              {project.scenes.map((scene, idx) => {
                const active = scene.id === selectedScene.id;
                return (
                  <button
                    key={scene.id}
                    type="button"
                    onClick={() => setSelectedId(scene.id)}
                    aria-label={`Select Scene ${idx + 1}: ${scene.title}`}
                    className={`relative w-20 aspect-[4/3] rounded-xl overflow-hidden border-2 shrink-0 transition-all ${
                      active
                        ? 'border-fuchsia-400 shadow-md shadow-purple-700/50 scale-[1.03]'
                        : 'border-violet-400/20 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={scene.imageUrl || styleMeta.previewImage}
                      alt={`Scene ${idx + 1} thumbnail`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/70 text-[10px] font-mono-tabular text-white">
                      {idx + 1}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Twin Action Row matching Reference Screen 8: Regenerate | Edit Scene */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleRegenerateImage(selectedScene)}
                disabled={busyAction !== null}
                className="min-h-[46px] px-4 py-2 rounded-2xl bg-[#0D0922] border border-violet-400/30 hover:border-fuchsia-400 text-xs sm:text-sm font-semibold text-white inline-flex items-center justify-center gap-2 disabled:opacity-50 transition-colors"
              >
                {busyAction === 'image' ? (
                  <Loader2 className="w-4 h-4 animate-spin text-cyan-300" />
                ) : (
                  <RefreshCw className="w-4 h-4 text-cyan-300" />
                )}
                <span>Regenerate</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowInspector(true);
                  inspectorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }}
                className="min-h-[46px] px-4 py-2 rounded-2xl bg-[#0D0922] border border-violet-400/30 hover:border-cyan-400 text-xs sm:text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Pencil className="w-4 h-4 text-fuchsia-300" />
                <span>Edit Scene</span>
              </button>
            </div>

            <input
              ref={uploadInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => handleUploadCustomFrame(e.target.files?.[0])}
              className="sr-only"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleGenerateOmniVideo(selectedScene)}
                disabled={busyAction !== null}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-violet-600/20 border border-violet-400/25 hover:bg-violet-600/35 text-xs font-medium text-violet-100 inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {busyAction === 'video' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Film className="w-3.5 h-3.5 text-fuchsia-300" />
                )}
                <span>Animate Clip</span>
              </button>

              <button
                type="button"
                onClick={() => uploadInputRef.current?.click()}
                disabled={busyAction !== null}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-[#0D0922] border border-violet-400/20 hover:bg-white/5 text-xs font-medium text-violet-200 inline-flex items-center justify-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5 text-cyan-300" />
                <span>Upload Frame</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onUpdateProject({ currentStep: 'editor', status: 'ready' });
                onNext();
              }}
              className="w-full studio-gradient-btn min-h-[50px] px-6 py-3 rounded-full text-sm font-semibold text-white inline-flex items-center justify-center gap-2"
            >
              <span>Next: Video Editor</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Right Column: Full Scene Inspector & Ordering Controls */}
          {showInspector && (
            <section
              ref={inspectorRef}
              className="lg:col-span-7 rounded-3xl studio-card p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-violet-400/15">
                <div className="flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-fuchsia-400" />
                  <h2 className="text-base font-bold text-white">
                    Edit Scene {selectedIndex + 1} of {project.scenes.length}
                  </h2>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => moveScene(selectedIndex, -1)}
                    disabled={selectedIndex <= 0}
                    aria-label="Move scene earlier"
                    className="w-9 h-9 rounded-full bg-[#0D0922] border border-violet-400/20 text-violet-200 hover:text-white flex items-center justify-center disabled:opacity-30"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveScene(selectedIndex, 1)}
                    disabled={selectedIndex >= project.scenes.length - 1}
                    aria-label="Move scene later"
                    className="w-9 h-9 rounded-full bg-[#0D0922] border border-violet-400/20 text-violet-200 hover:text-white flex items-center justify-center disabled:opacity-30"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                  {project.scenes.length > 1 && (
                    <button
                      type="button"
                      onClick={() => deleteScene(selectedScene.id)}
                      aria-label="Delete scene"
                      className="w-9 h-9 rounded-full bg-rose-500/12 border border-rose-400/25 text-rose-300 hover:bg-rose-500/25 flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="scene-title" className="block text-xs text-violet-300/80">
                  Scene Heading
                </label>
                <input
                  id="scene-title"
                  type="text"
                  value={selectedScene.title}
                  onChange={(e) => updateScene(selectedScene.id, { title: e.target.value })}
                  className="w-full min-h-[42px] rounded-2xl bg-[#0D0922] border border-violet-400/22 px-3.5 text-sm text-white focus:outline-none focus:border-fuchsia-400"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="scene-narration" className="block text-xs text-violet-300/80">
                  Voiceover Narration ({project.language === 'hi' ? 'Hindi' : 'English'})
                </label>
                <textarea
                  id="scene-narration"
                  rows={3}
                  value={selectedScene.narration}
                  onChange={(e) => updateScene(selectedScene.id, { narration: e.target.value })}
                  className="w-full rounded-2xl bg-[#0D0922] border border-violet-400/22 p-3.5 text-sm text-white focus:outline-none focus:border-fuchsia-400"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="scene-dialogue" className="block text-xs text-violet-300/80">
                  Optional Character Dialogue
                </label>
                <input
                  id="scene-dialogue"
                  type="text"
                  value={selectedScene.dialogue || ''}
                  onChange={(e) => updateScene(selectedScene.id, { dialogue: e.target.value })}
                  placeholder="Optional spoken line for this scene"
                  className="w-full min-h-[42px] rounded-2xl bg-[#0D0922] border border-violet-400/22 px-3.5 text-sm text-white placeholder:text-violet-300/40 focus:outline-none focus:border-fuchsia-400"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="scene-prompt" className="block text-xs text-violet-300/80">
                  Visual Consistency Prompt
                </label>
                <textarea
                  id="scene-prompt"
                  rows={2}
                  value={selectedScene.visualPrompt}
                  onChange={(e) => updateScene(selectedScene.id, { visualPrompt: e.target.value })}
                  className="w-full rounded-2xl bg-[#0D0922] border border-violet-400/22 p-3.5 text-xs text-violet-100 focus:outline-none focus:border-fuchsia-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="scene-motion" className="block text-xs text-violet-300/80">
                    Camera Motion
                  </label>
                  <select
                    id="scene-motion"
                    value={selectedScene.cameraMotion}
                    onChange={(e) =>
                      updateScene(selectedScene.id, {
                        cameraMotion: e.target.value as SceneItem['cameraMotion'],
                      })
                    }
                    className="w-full min-h-[42px] rounded-2xl bg-[#0D0922] border border-violet-400/22 px-3 text-xs text-white"
                  >
                    <option value="zoom_in">Slow Zoom In</option>
                    <option value="zoom_out">Slow Zoom Out</option>
                    <option value="pan_left">Pan Left</option>
                    <option value="pan_right">Pan Right</option>
                    <option value="static">Steady Frame</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="scene-duration" className="block text-xs text-violet-300/80">
                    Duration ({selectedScene.durationSec}s)
                  </label>
                  <input
                    id="scene-duration"
                    type="range"
                    min={2}
                    max={10}
                    step={1}
                    value={selectedScene.durationSec}
                    onChange={(e) =>
                      updateScene(selectedScene.id, { durationSec: Number(e.target.value) })
                    }
                    className="w-full accent-fuchsia-500 mt-2.5"
                  />
                </div>
              </div>

              {/* Scene TTS Audio Block */}
              <div className="rounded-2xl studio-card-inner p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white inline-flex items-center gap-1.5">
                    <Volume2 className="w-4 h-4 text-cyan-300" />
                    Scene Voiceover Audio ({project.voiceName})
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRegenerateVoice(selectedScene)}
                    disabled={busyAction !== null}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-violet-600/30 border border-violet-400/35 hover:bg-violet-600/45 text-xs font-semibold text-violet-100 inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {busyAction === 'voice' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    <span>{selectedScene.audioUrl ? 'Regenerate TTS' : 'Generate TTS'}</span>
                  </button>
                </div>
                {selectedScene.audioUrl ? (
                  <audio controls src={selectedScene.audioUrl} className="w-full h-9" />
                ) : (
                  <p className="text-xs text-violet-300/65">
                    Synthesize Hindi or English voiceover directly with Gemini 3.8 TTS.
                  </p>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
