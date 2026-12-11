import type { RenderJobStatus, SceneItem, SubtitleStyle, TransitionStyle, VideoResolution } from '../types/studio';
import { normalizeBackendUrl, resolveMediaUrl } from '../utils/apiUrlLogic';

export interface ApiErrorPayload {
  ok: false;
  error: string;
  code?: string;
  requiresBilling?: boolean;
}

export class StudioApiError extends Error {
  code: string;
  requiresBilling: boolean;
  status: number;

  constructor(message: string, code = 'API_ERROR', requiresBilling = false, status = 500) {
    super(message);
    this.code = code;
    this.requiresBilling = requiresBilling;
    this.status = status;
  }
}

const BACKEND_URL_STORAGE_KEY = 'julie_ai_backend_url';

export function getBackendBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const saved = (window.localStorage.getItem(BACKEND_URL_STORAGE_KEY) || '').trim();
    if (saved) return saved.replace(/\/+$/, '');
  }
  const envBase = ((import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_BASE_URL || '').trim();
  return envBase.replace(/\/+$/, '');
}

export function setBackendBaseUrl(url: string): { ok: true; url: string } | { ok: false; error: string } {
  const normalized = normalizeBackendUrl(url);
  if (!normalized.ok) {
    return normalized;
  }
  if (typeof window !== 'undefined') {
    if (normalized.url) {
      window.localStorage.setItem(BACKEND_URL_STORAGE_KEY, normalized.url);
    } else {
      window.localStorage.removeItem(BACKEND_URL_STORAGE_KEY);
    }
  }
  return normalized;
}

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const base = getBackendBaseUrl();
  if (!base) return path;
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

export function resolveStoredMediaUrl(url: string | undefined): string {
  return resolveMediaUrl(url, getBackendBaseUrl());
}

export interface BackendConnectionCheck {
  ok: boolean;
  url: string;
  geminiConfigured: boolean;
  providers?: Record<string, { id: string; label: string; tier: string; active: boolean }>;
  error?: string;
}

export async function testBackendConnection(rawUrl: string): Promise<BackendConnectionCheck> {
  const normalized = normalizeBackendUrl(rawUrl);
  if (!normalized.ok) {
    return { ok: false, url: rawUrl, geminiConfigured: false, error: normalized.error };
  }
  const targetBase = normalized.url;
  const endpoint = targetBase ? `${targetBase}/api/system/providers` : '/api/system/providers';
  try {
    const res = await fetch(endpoint);
    const data = await res.json().catch(() => null);
    if (!res.ok || !data || data.ok !== true) {
      return {
        ok: false,
        url: targetBase,
        geminiConfigured: false,
        error: `Server responded with HTTP ${res.status}. Make sure this is your deployed Julie Ai Cloud Run URL.`,
      };
    }
    return {
      ok: true,
      url: targetBase,
      geminiConfigured: Boolean(data.geminiConfigured),
      providers: data.providers,
    };
  } catch {
    return {
      ok: false,
      url: targetBase,
      geminiConfigured: false,
      error: 'Could not connect to that server URL. Verify it is live in Google Cloud Run and allows public access.',
    };
  }
}

function isBundledNativeLocalhost(): boolean {
  if (typeof window === 'undefined') return false;
  const origin = window.location.origin;
  return (
    (origin === 'https://localhost' || origin === 'capacitor://localhost') &&
    !getBackendBaseUrl()
  );
}

function resolveJobMediaUrls(job: RenderJobStatus): RenderJobStatus {
  const base = getBackendBaseUrl();
  if (!base) return job;
  return {
    ...job,
    outputUrl: job.outputUrl ? resolveMediaUrl(job.outputUrl, base) : job.outputUrl,
    srtUrl: job.srtUrl ? resolveMediaUrl(job.srtUrl, base) : job.srtUrl,
  };
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  if (isBundledNativeLocalhost()) {
    throw new StudioApiError(
      'Cloud AI & FFmpeg server URL is not configured yet. Connect your deployed Julie Ai Cloud Run URL below or in Settings.',
      'BACKEND_URL_REQUIRED',
      false,
      503
    );
  }
  let res: Response;
  try {
    res = await fetch(resolveApiUrl(url), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new StudioApiError(
      'Unable to reach the Julie Ai backend server. Check your internet connection or Cloud Backend URL in Settings.',
      'NETWORK_ERROR',
      false,
      503
    );
  }
  const data = await res.json().catch(() => ({ ok: false, error: 'Invalid server response' }));
  if (!res.ok || data.ok === false) {
    throw new StudioApiError(
      data.error || `Request failed (${res.status})`,
      data.code || 'API_ERROR',
      Boolean(data.requiresBilling),
      res.status
    );
  }
  return data as T;
}

async function getJson<T>(url: string): Promise<T> {
  if (isBundledNativeLocalhost()) {
    throw new StudioApiError(
      'Cloud AI & FFmpeg server URL is not configured yet. Connect your deployed Julie Ai Cloud Run URL below or in Settings.',
      'BACKEND_URL_REQUIRED',
      false,
      503
    );
  }
  let res: Response;
  try {
    res = await fetch(resolveApiUrl(url));
  } catch {
    throw new StudioApiError(
      'Unable to reach the Julie Ai backend server. Check your internet connection or Cloud Backend URL in Settings.',
      'NETWORK_ERROR',
      false,
      503
    );
  }
  const data = await res.json().catch(() => ({ ok: false, error: 'Invalid server response' }));
  if (!res.ok || data.ok === false) {
    throw new StudioApiError(
      data.error || `Request failed (${res.status})`,
      data.code || 'API_ERROR',
      Boolean(data.requiresBilling),
      res.status
    );
  }
  return data as T;
}

export const studioApi = {
  getProviders() {
    return getJson<{
      ok: true;
      geminiConfigured: boolean;
      providers: Record<string, { id: string; label: string; tier: string; active: boolean }>;
      storage: { mediaFiles: number; renderFiles: number; totalBytes: number; mediaDir: string };
    }>('/api/system/providers');
  },

  getStorageStats() {
    return getJson<{
      ok: true;
      storage: { mediaFiles: number; renderFiles: number; totalBytes: number; mediaDir: string };
      recentJobs: RenderJobStatus[];
    }>('/api/system/storage');
  },

  cleanupStorage() {
    return postJson<{
      ok: true;
      deletedFiles: number;
      storage: { mediaFiles: number; renderFiles: number; totalBytes: number; mediaDir: string };
    }>('/api/system/storage/cleanup', {});
  },

  async uploadImage(dataUrl: string) {
    const res = await postJson<{ ok: true; url: string; sizeBytes: number }>('/api/media/upload', {
      dataUrl,
    });
    return { ...res, url: resolveStoredMediaUrl(res.url) };
  },

  analyzeStory(payload: {
    title: string;
    rawStory: string;
    language: 'en' | 'hi';
    visualStyle: string;
    characters: Array<{ name: string; description: string; aiTraits: string }>;
    maxScenes?: number;
  }) {
    return postJson<{
      ok: true;
      provider: string;
      durationMs: number;
      suggestedTitle: string;
      detectedLanguage: 'en' | 'hi';
      correctedStory: string;
      scenes: Array<{
        title: string;
        narration: string;
        dialogue: string;
        visualPrompt: string;
        cameraMotion: 'zoom_in' | 'zoom_out' | 'pan_left' | 'pan_right' | 'static';
        durationSec: number;
      }>;
    }>('/api/ai/analyze-story', payload);
  },

  analyzeCharacter(payload: { name: string; imageUrl: string; userNotes?: string }) {
    return postJson<{
      ok: true;
      provider: string;
      durationMs: number;
      aiTraits: string;
    }>('/api/ai/analyze-character', payload);
  },

  async generateVoiceover(payload: {
    text: string;
    language: 'en' | 'hi';
    voiceName: string;
    styleHint?: string;
  }) {
    const res = await postJson<{
      ok: true;
      audioUrl: string;
      provider: string;
      durationMs: number;
    }>('/api/ai/generate-voiceover', payload);
    return { ...res, audioUrl: resolveStoredMediaUrl(res.audioUrl) };
  },

  async generateSceneImage(payload: {
    visualPrompt: string;
    styleDirective: string;
    characterImageUrls: string[];
  }) {
    const res = await postJson<{
      ok: true;
      imageUrl: string;
      provider: string;
      durationMs: number;
    }>('/api/ai/generate-scene-image', payload);
    return { ...res, imageUrl: resolveStoredMediaUrl(res.imageUrl) };
  },

  async generateSceneVideo(payload: {
    imageUrl: string;
    motionPrompt: string;
    resolution: VideoResolution;
    durationSec: number;
  }) {
    const res = await postJson<{
      ok: true;
      videoUrl: string;
      provider: string;
      durationMs: number;
    }>('/api/ai/generate-scene-video', payload);
    return { ...res, videoUrl: resolveStoredMediaUrl(res.videoUrl) };
  },

  async generateMusic(prompt: string) {
    const res = await postJson<{
      ok: true;
      audioUrl: string;
      provider: string;
      durationMs: number;
    }>('/api/ai/generate-music', { prompt });
    return { ...res, audioUrl: resolveStoredMediaUrl(res.audioUrl) };
  },

  async startVideoRender(payload: {
    projectId: string;
    title: string;
    resolution: VideoResolution;
    fps: number;
    narrationSpeed: number;
    musicTrack: string;
    customMusicUrl?: string;
    transitionStyle: TransitionStyle;
    includeIntro: boolean;
    includeOutro: boolean;
    subtitleStyle: SubtitleStyle;
    scenes: SceneItem[];
  }) {
    const res = await postJson<{ ok: true; job: RenderJobStatus }>('/api/video/render', payload);
    return { ...res, job: resolveJobMediaUrls(res.job) };
  },

  async getRenderJob(jobId: string) {
    const res = await getJson<{ ok: true; job: RenderJobStatus }>(
      `/api/video/jobs/${encodeURIComponent(jobId)}`
    );
    return { ...res, job: resolveJobMediaUrls(res.job) };
  },
};
