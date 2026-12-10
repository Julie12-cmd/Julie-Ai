import type {
  AppScreen,
  ProjectStep,
  SceneItem,
  SubtitleCue,
  SupportedLanguage,
  VideoResolution,
  VisualStyleId,
} from '../types/studio';

export const BLUEPRINT_LIMITS = {
  TITLE_MAX: 140,
  STORY_MAX: 12000,
  CHARACTER_NAME_MAX: 80,
  CHARACTER_DESC_MAX: 1500,
  SCENE_TITLE_MAX: 140,
  SCENE_NARRATION_MAX: 1500,
  SCENE_PROMPT_MAX: 2000,
  URL_MAX: 500,
  ID_PATTERN: /^[a-zA-Z0-9_-]{1,128}$/,
} as const;

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned.length > 0 ? cleaned : `id_${Date.now()}`;
}

export function clampString(value: string, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function detectStoryLanguage(text: string): SupportedLanguage {
  const devanagariMatches = text.match(/[\u0900-\u097F]/g);
  if (devanagariMatches && devanagariMatches.length >= 4) {
    return 'hi';
  }
  return 'en';
}

export function validateStoryInput(title: string, story: string): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  const trimmedTitle = title.trim();
  const trimmedStory = story.trim();

  if (trimmedTitle.length < 2) {
    errors.push('Enter a project title with at least 2 characters.');
  }
  if (trimmedTitle.length > BLUEPRINT_LIMITS.TITLE_MAX) {
    errors.push(`Title must be ${BLUEPRINT_LIMITS.TITLE_MAX} characters or fewer.`);
  }
  if (trimmedStory.length < 20) {
    errors.push('Write at least 20 characters of story sentences or bullet points.');
  }
  if (trimmedStory.length > BLUEPRINT_LIMITS.STORY_MAX) {
    errors.push(`Story must be ${BLUEPRINT_LIMITS.STORY_MAX} characters or fewer.`);
  }

  return { valid: errors.length === 0, errors };
}

export function estimateGenerationCredits(params: {
  sceneCount: number;
  resolution: VideoResolution;
  useAiVideoClips?: boolean;
  useAiMusic?: boolean;
}): number {
  const scenes = Math.max(1, Math.min(20, Math.round(params.sceneCount)));
  const baseStoryCredits = 2;
  const perSceneImageAndTts = 3;
  const videoClipBonus = params.useAiVideoClips ? scenes * 4 : 0;
  const resolutionMultiplier = params.resolution === '1080p' ? 1.25 : 1;
  const musicCredits = params.useAiMusic ? 3 : 0;

  return Math.ceil(
    (baseStoryCredits + scenes * perSceneImageAndTts + videoClipBonus + musicCredits) *
      resolutionMultiplier
  );
}

export function formatSrtTime(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = Math.floor(safe % 60);
  const millis = Math.round((safe - Math.floor(safe)) * 1000);

  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  const ms = String(Math.min(999, millis)).padStart(3, '0');
  return `${hh}:${mm}:${ss},${ms}`;
}

export function buildSubtitleCues(
  scenes: Pick<SceneItem, 'narration' | 'dialogue' | 'durationSec'>[],
  introOffsetSec = 0
): SubtitleCue[] {
  const cues: SubtitleCue[] = [];
  let cursor = Math.max(0, introOffsetSec);
  let idx = 1;

  for (const scene of scenes) {
    const duration = Math.max(1, Number(scene.durationSec) || 4);
    const combinedText = [scene.narration?.trim(), scene.dialogue?.trim()]
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!combinedText) {
      cursor += duration;
      continue;
    }

    const words = combinedText.split(' ');
    const maxWordsPerCue = 8;
    const chunks: string[] = [];
    for (let i = 0; i < words.length; i += maxWordsPerCue) {
      chunks.push(words.slice(i, i + maxWordsPerCue).join(' '));
    }

    const totalWeight = chunks.reduce((sum, c) => sum + Math.max(1, c.length), 0);
    let localStart = cursor;

    for (const chunk of chunks) {
      const share = (Math.max(1, chunk.length) / totalWeight) * duration;
      const localEnd = Math.min(cursor + duration, localStart + Math.max(0.6, share));
      cues.push({
        index: idx++,
        startSec: Number(localStart.toFixed(2)),
        endSec: Number(localEnd.toFixed(2)),
        text: chunk,
      });
      localStart = localEnd;
    }

    cursor += duration;
  }

  return cues;
}

export function serializeCuesToSrt(cues: SubtitleCue[]): string {
  return cues
    .map(
      (cue) =>
        `${cue.index}\n${formatSrtTime(cue.startSec)} --> ${formatSrtTime(cue.endSec)}\n${cue.text}\n`
    )
    .join('\n');
}

export function resolveScreenForProjectStep(step: ProjectStep): AppScreen {
  switch (step) {
    case 'story':
      return 'create_story';
    case 'characters':
      return 'characters';
    case 'style':
      return 'style';
    case 'generating':
      return 'generating';
    case 'scenes':
      return 'scenes';
    case 'editor':
      return 'editor';
    case 'export':
      return 'export';
    default:
      return 'create_story';
  }
}

export function getTotalDurationSec(
  scenes: Pick<SceneItem, 'durationSec'>[],
  includeIntro: boolean,
  includeOutro: boolean
): number {
  const scenesSum = scenes.reduce((acc, s) => acc + Math.max(1, Number(s.durationSec) || 4), 0);
  return scenesSum + (includeIntro ? 2 : 0) + (includeOutro ? 2 : 0);
}

export function formatDurationCompact(seconds: number): string {
  const rounded = Math.max(0, Math.round(seconds));
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function getStyleMeta(style: VisualStyleId): {
  id: VisualStyleId;
  name: string;
  summary: string;
  previewImage: string;
  promptDirective: string;
} {
  const map: Record<
    VisualStyleId,
    {
      id: VisualStyleId;
      name: string;
      summary: string;
      previewImage: string;
      promptDirective: string;
    }
  > = {
    '3d_animated': {
      id: '3d_animated',
      name: 'Animated 3D',
      summary: 'Expressive Pixar-grade volumetric lighting and tactile 3D characters.',
      previewImage: '/src/assets/images/style_3d_animated_1796919190364.jpg',
      promptDirective:
        'High-end 3D animated feature film still, soft volumetric lighting, rich textures, expressive stylized characters, cinematic depth of field',
    },
    cartoon: {
      id: 'cartoon',
      name: 'Cartoon 2D',
      summary: 'Bold ink lines, vibrant warm palettes, and lively hand-drawn charm.',
      previewImage: '/src/assets/images/style_cartoon_1796919192047.jpg',
      promptDirective:
        'Vibrant 2D animated feature film still, bold clean ink outlines, expressive shapes, warm hand-painted background art',
    },
    cinematic: {
      id: 'cinematic',
      name: 'Realistic Cinematic',
      summary: '35mm anamorphic depth, dramatic golden-hour realism, documentary grain.',
      previewImage: '/src/assets/images/style_cinematic_1796919188606.jpg',
      promptDirective:
        'Photorealistic 35mm cinema still, anamorphic shallow depth of field, natural atmospheric lighting, authentic film color grading',
    },
    anime: {
      id: 'anime',
      name: 'Anime Film',
      summary: 'Crisp cel shading, luminous clouds, and dramatic theatrical framing.',
      previewImage: '/src/assets/images/style_anime_1796919191360.jpg',
      promptDirective:
        'Theatrical Japanese anime film key visual, crisp cel shading, dramatic painted sky reflections, atmospheric golden-hour lighting',
    },
    illustration: {
      id: 'illustration',
      name: 'Storytelling Illustration',
      summary: 'Painterly gouache brushstrokes and classic picture-book warmth.',
      previewImage: '/src/assets/images/style_illustration_1796919189422.jpg',
      promptDirective:
        'Editorial storytelling gouache and ink illustration, tactile painterly brushstrokes, warm lantern glow, timeless storybook framing',
    },
  };
  return map[style];
}

export const VOICE_OPTIONS = [
  { id: 'Kore', label: 'Kore — Warm Storytelling (Female)', gender: 'female' as const, languages: ['en', 'hi'] },
  { id: 'Zephyr', label: 'Zephyr — Bright Energetic (Female)', gender: 'female' as const, languages: ['en', 'hi'] },
  { id: 'Charon', label: 'Charon — Deep Documentary (Male)', gender: 'male' as const, languages: ['en', 'hi'] },
  { id: 'Fenrir', label: 'Fenrir — Dramatic Narrator (Male)', gender: 'male' as const, languages: ['en', 'hi'] },
  { id: 'Puck', label: 'Puck — Friendly Conversational (Male)', gender: 'male' as const, languages: ['en', 'hi'] },
] as const;

export const MUSIC_TRACKS = [
  { id: 'ambient_indigo', name: 'Midnight Horizon (Ambient Synth)', mood: 'Atmospheric & Cinematic' },
  { id: 'warm_acoustic', name: 'Lantern Walk (Warm Storytelling)', mood: 'Gentle & Heartfelt' },
  { id: 'cinematic_pulse', name: 'Rising Tempo (Trailer Pulse)', mood: 'Dramatic & Energetic' },
  { id: 'gentle_lofi', name: 'Rainy Studio (Lo-Fi Beats)', mood: 'Modern & Relaxed' },
  { id: 'none', name: 'No Background Music', mood: 'Voiceover Only' },
] as const;
