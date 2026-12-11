import { GoogleGenAI, Type } from '@google/genai';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { extractLocalAssetPath } from '../../src/utils/apiUrlLogic.ts';

export const MEDIA_DIR = '/tmp/ai-shorts-studio/media';
export const RENDER_DIR = '/tmp/ai-shorts-studio/renders';

export function ensureStorageDirs() {
  fs.mkdirSync(MEDIA_DIR, { recursive: true });
  fs.mkdirSync(RENDER_DIR, { recursive: true });
}

export interface ProviderRegistryStatus {
  geminiConfigured: boolean;
  providers: {
    llm: { id: string; label: string; tier: 'free_or_paid'; active: boolean };
    vision: { id: string; label: string; tier: 'free_or_paid'; active: boolean };
    tts: { id: string; label: string; tier: 'free_or_paid'; active: boolean };
    image: { id: string; label: string; tier: 'paid_required'; active: boolean };
    video: { id: string; label: string; tier: 'hybrid_ffmpeg_or_paid'; active: boolean };
    music: { id: string; label: string; tier: 'hybrid_studio_or_paid'; active: boolean };
  };
}

function getApiKey(): string {
  return (process.env.GEMINI_API_KEY || '').trim();
}

let sharedAi: GoogleGenAI | null = null;
let sharedTtsAi: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new ProviderError(
      'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.',
      'API_KEY_MISSING',
      false,
      503
    );
  }
  if (!sharedAi) {
    sharedAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return sharedAi;
}

function getTtsClient(): GoogleGenAI {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new ProviderError(
      'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets.',
      'API_KEY_MISSING',
      false,
      503
    );
  }
  if (!sharedTtsAi) {
    sharedTtsAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return sharedTtsAi;
}

export class ProviderError extends Error {
  code: string;
  requiresBilling: boolean;
  statusCode: number;

  constructor(message: string, code: string, requiresBilling = false, statusCode = 500) {
    super(message);
    this.code = code;
    this.requiresBilling = requiresBilling;
    this.statusCode = statusCode;
  }
}

function classifyGeminiError(err: unknown, modelName: string, paidModel = false): ProviderError {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();

  if (
    lower.includes('resource_exhausted') ||
    lower.includes('429') ||
    lower.includes('billing') ||
    lower.includes('quota') ||
    lower.includes('permission_denied') ||
    lower.includes('403')
  ) {
    if (paidModel) {
      return new ProviderError(
        `${modelName} is not enabled on the current server API key. Use the built-in Studio Upload or FFmpeg motion engine.`,
        'PAID_API_REQUIRED',
        true,
        402
      );
    }
    return new ProviderError(
      `Gemini API quota or permission error (${modelName}): ${msg}`,
      'QUOTA_OR_PERMISSION',
      false,
      429
    );
  }

  if (lower.includes('api_key_invalid') || lower.includes('api key not valid')) {
    return new ProviderError(
      'The configured GEMINI_API_KEY is invalid. Check your key in Settings > Secrets.',
      'API_KEY_INVALID',
      false,
      401
    );
  }

  return new ProviderError(`AI provider error (${modelName}): ${msg}`, 'PROVIDER_ERROR', false, 502);
}

export function getProviderRegistryStatus(): ProviderRegistryStatus {
  const configured = Boolean(getApiKey());
  return {
    geminiConfigured: configured,
    providers: {
      llm: {
        id: 'gemini-4-hydrogen',
        label: 'Gemini 4 Hydrogen (Story & Script)',
        tier: 'free_or_paid',
        active: configured,
      },
      vision: {
        id: 'gemini-4-hydrogen',
        label: 'Gemini 4 Hydrogen Vision (Character Traits)',
        tier: 'free_or_paid',
        active: configured,
      },
      tts: {
        id: 'gemini-3.8-flash-lite-tts',
        label: 'Gemini 3.8 Flash Lite TTS (Hindi & English)',
        tier: 'free_or_paid',
        active: configured,
      },
      image: {
        id: 'gemini-3.1-flash-lite-image',
        label: 'Gemini Flash Image (Optional Scene Generator)',
        tier: 'paid_required',
        active: configured,
      },
      video: {
        id: 'ffmpeg-ken-burns + gemini-omni-1.2-flash',
        label: 'FFmpeg 30fps Motion Engine + Omni Flash Video',
        tier: 'hybrid_ffmpeg_or_paid',
        active: true,
      },
      music: {
        id: 'studio-synth + lyria-3-clip-preview',
        label: 'Studio Audio Beds + Lyria 3 AI Music',
        tier: 'hybrid_studio_or_paid',
        active: true,
      },
    },
  };
}

export function saveMediaFile(buffer: Buffer, ext: string): string {
  ensureStorageDirs();
  const safeExt = ext.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'bin';
  const filename = `${crypto.randomUUID()}.${safeExt}`;
  const fullPath = path.resolve(MEDIA_DIR, filename);
  if (!fullPath.startsWith(MEDIA_DIR + path.sep)) {
    throw new Error('Invalid media path');
  }
  fs.writeFileSync(fullPath, buffer);
  return `/api/media/${filename}`;
}

export function readLocalMediaAsBase64(mediaUrl: string): { data: string; mimeType: string } | null {
  try {
    const localPath = extractLocalAssetPath(mediaUrl);
    if (!localPath) return null;

    if (localPath.startsWith('/api/media/')) {
      const filename = path.basename(localPath);
      if (!/^[a-zA-Z0-9._-]+$/.test(filename)) return null;
      const fullPath = path.resolve(MEDIA_DIR, filename);
      if (!fullPath.startsWith(MEDIA_DIR + path.sep) || !fs.existsSync(fullPath)) return null;
      const ext = path.extname(filename).toLowerCase();
      const mimeType =
        ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
      return { data: fs.readFileSync(fullPath).toString('base64'), mimeType };
    }
    if (localPath.startsWith('/src/assets/images/')) {
      const baseDir = path.resolve(process.cwd(), 'src/assets/images');
      const filename = path.basename(localPath);
      const fullPath = path.resolve(baseDir, filename);
      if (!fullPath.startsWith(baseDir + path.sep) || !fs.existsSync(fullPath)) return null;
      return { data: fs.readFileSync(fullPath).toString('base64'), mimeType: 'image/jpeg' };
    }
  } catch {
    return null;
  }
  return null;
}

export interface AnalyzedStoryResult {
  correctedStory: string;
  detectedLanguage: 'en' | 'hi';
  suggestedTitle: string;
  scenes: Array<{
    title: string;
    narration: string;
    dialogue: string;
    visualPrompt: string;
    cameraMotion: 'zoom_in' | 'zoom_out' | 'pan_left' | 'pan_right' | 'static';
    durationSec: number;
  }>;
}

export async function analyzeStoryToScenes(input: {
  title: string;
  rawStory: string;
  language: 'en' | 'hi';
  visualStyle: string;
  characters: Array<{ name: string; description: string; aiTraits: string }>;
  maxScenes?: number;
}): Promise<AnalyzedStoryResult> {
  const ai = getAiClient();
  const maxScenes = Math.max(3, Math.min(8, input.maxScenes ?? 5));

  const charRoster =
    input.characters.length > 0
      ? input.characters
          .map(
            (c, i) =>
              `Character ${i + 1}: ${c.name}. User Notes: ${c.description || 'None'}. Visual Appearance Traits: ${c.aiTraits || 'Consistent outfit and face'}.`
          )
          .join('\n')
      : 'No uploaded character images yet; invent cohesive visual appearance traits for the protagonist and keep them identical across every scene.';

  const langInstruction =
    input.language === 'hi'
      ? 'Write correctedStory, scene titles, narration, and dialogue in natural, expressive Hindi (Devanagari script). Write visualPrompt in vivid English for image/video generation models.'
      : 'Write correctedStory, scene titles, narration, dialogue, and visualPrompt in clear, natural English.';

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Project Title: ${input.title}\nPreferred Visual Style: ${input.visualStyle}\nTarget Scene Count: ${maxScenes}\n\nCharacters:\n${charRoster}\n\nRaw Story / Points:\n${input.rawStory}`,
      config: {
        systemInstruction:
          `You are a senior short-form vertical video director for YouTube Shorts, Instagram Reels, and Facebook Reels. ` +
          `First correct grammar and organize the user's story into a punchy, engaging short-video narrative. ` +
          `Then break it into 3 to ${maxScenes} sequential 9:16 vertical scenes (total 20 to 45 seconds). ` +
          `In every scene's visualPrompt, explicitly repeat exact character clothing, hairstyle, age, and facial traits so character appearance stays 100% consistent across all scenes. ` +
          `Keep each scene narration concise (1–2 natural sentences, 4–7 seconds spoken). ` +
          langInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggestedTitle: { type: Type.STRING },
            detectedLanguage: { type: Type.STRING, enum: ['en', 'hi'] },
            correctedStory: { type: Type.STRING },
            scenes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  narration: { type: Type.STRING },
                  dialogue: { type: Type.STRING },
                  visualPrompt: { type: Type.STRING },
                  cameraMotion: {
                    type: Type.STRING,
                    enum: ['zoom_in', 'zoom_out', 'pan_left', 'pan_right', 'static'],
                  },
                  durationSec: { type: Type.NUMBER },
                },
                required: ['title', 'narration', 'visualPrompt', 'cameraMotion', 'durationSec'],
              },
            },
          },
          required: ['suggestedTitle', 'detectedLanguage', 'correctedStory', 'scenes'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as AnalyzedStoryResult;
    if (!Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
      throw new Error('Model returned an empty scene list.');
    }

    return {
      suggestedTitle: parsed.suggestedTitle || input.title,
      detectedLanguage: parsed.detectedLanguage === 'hi' ? 'hi' : 'en',
      correctedStory: parsed.correctedStory || input.rawStory,
      scenes: parsed.scenes.slice(0, maxScenes).map((s, i) => ({
        title: (s.title || `Scene ${i + 1}`).slice(0, 140),
        narration: (s.narration || '').slice(0, 1500),
        dialogue: (s.dialogue || '').slice(0, 1500),
        visualPrompt: (s.visualPrompt || '').slice(0, 2000),
        cameraMotion: ['zoom_in', 'zoom_out', 'pan_left', 'pan_right', 'static'].includes(
          s.cameraMotion
        )
          ? s.cameraMotion
          : 'zoom_in',
        durationSec: Math.max(3, Math.min(10, Math.round(Number(s.durationSec) || 5))),
      })),
    };
  } catch (err) {
    if (err instanceof ProviderError) throw err;
    throw classifyGeminiError(err, 'gemini-4-hydrogen', false);
  }
}

export async function analyzeCharacterImage(input: {
  name: string;
  imageUrl: string;
  userNotes?: string;
}): Promise<{ aiTraits: string }> {
  const ai = getAiClient();
  const imgData = readLocalMediaAsBase64(input.imageUrl);
  if (!imgData) {
    throw new ProviderError(
      'Uploaded character reference image could not be read on server.',
      'IMAGE_NOT_FOUND',
      false,
      400
    );
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: imgData.mimeType,
              data: imgData.data,
            },
          },
          {
            text:
              `Analyze this character reference image for "${input.name}". ` +
              `User notes: "${input.userNotes || 'None'}". ` +
              `Produce a concise, concrete 2-3 sentence visual consistency sheet describing apparent age, face shape, skin tone, hair style and color, eyewear/accessories, and exact clothing colors/fabrics so an AI image generator reproduces the exact same character in every scene.`,
          },
        ],
      },
    });

    const traits = (response.text ?? '').trim().slice(0, 1500);
    if (!traits) {
      throw new Error('No visual description returned.');
    }
    return { aiTraits: traits };
  } catch (err) {
    if (err instanceof ProviderError) throw err;
    throw classifyGeminiError(err, 'gemini-4-hydrogen', false);
  }
}

export async function generateVoiceoverAudio(input: {
  text: string;
  language: 'en' | 'hi';
  voiceName: string;
  styleHint?: string;
}): Promise<{ audioUrl: string; provider: string }> {
  const ttsAi = getTtsClient();
  const allowedVoices = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'];
  const safeVoice = allowedVoices.includes(input.voiceName) ? input.voiceName : 'Kore';

  const stylePrompt =
    input.styleHint ||
    (input.language === 'hi'
      ? 'Natural, warm Hindi short-film storyteller narration with clear diction'
      : 'Natural, engaging English short-film storyteller narration with clear pacing');

  try {
    const response = await ttsAi.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: input.text.slice(0, 1500),
              speechMetadata: {
                style: stylePrompt,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: safeVoice },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error('TTS model returned no audio bytes.');
    }

    const wavBuffer = Buffer.from(base64Audio, 'base64');
    const audioUrl = saveMediaFile(wavBuffer, 'wav');
    return { audioUrl, provider: 'gemini-3.8-flash-lite-tts' };
  } catch (err) {
    if (err instanceof ProviderError) throw err;
    throw classifyGeminiError(err, 'gemini-3.8-flash-lite-tts', false);
  }
}

export async function generateSceneImage(input: {
  visualPrompt: string;
  styleDirective: string;
  characterImageUrls: string[];
}): Promise<{ imageUrl: string; provider: string }> {
  const ai = getAiClient();
  const parts: Array<
    { inlineData: { data: string; mimeType: string } } | { text: string }
  > = [];

  for (const url of input.characterImageUrls.slice(0, 3)) {
    const img = readLocalMediaAsBase64(url);
    if (img) {
      parts.push({ inlineData: { data: img.data, mimeType: img.mimeType } });
    }
  }

  parts.push({
    text:
      `Generate a vertical 9:16 storyboard frame. Style: ${input.styleDirective}. ` +
      `Maintain exact character facial features, hair, and clothing from any provided reference image(s). ` +
      `Scene description: ${input.visualPrompt}. No text or watermarks in the frame.`,
  });

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite-image',
      contents: { parts },
      config: {
        imageConfig: {
          aspectRatio: '9:16',
        },
      },
    });

    for (const part of response.candidates?.[0]?.content?.parts ?? []) {
      if (part.thought) continue;
      if (part.inlineData?.data) {
        const mime = part.inlineData.mimeType ?? 'image/png';
        const ext = mime.includes('jpeg') ? 'jpg' : mime.includes('webp') ? 'webp' : 'png';
        const imageUrl = saveMediaFile(Buffer.from(part.inlineData.data, 'base64'), ext);
        return { imageUrl, provider: 'gemini-3.1-flash-lite-image' };
      }
    }

    throw new Error('Image model returned no image output.');
  } catch (err) {
    if (err instanceof ProviderError) throw err;
    throw classifyGeminiError(err, 'gemini-3.1-flash-lite-image', true);
  }
}

export async function generateSceneVideoWithOmni(input: {
  imageUrl: string;
  motionPrompt: string;
  resolution: '720p' | '1080p';
  durationSec: number;
}): Promise<{ videoUrl: string; provider: string }> {
  const ai = getAiClient();
  const img = readLocalMediaAsBase64(input.imageUrl);
  const clampedDur = Math.max(3, Math.min(10, Math.round(input.durationSec)));

  try {
    const interactionInput = img
      ? [
          { type: 'image' as const, mime_type: img.mimeType, data: img.data },
          { type: 'text' as const, text: input.motionPrompt },
        ]
      : input.motionPrompt;

    const interaction = await ai.interactions.create(
      {
        model: 'gemini-omni-1.2-flash',
        input: interactionInput,
        background: false,
        store: false,
        stream: false,
        response_format: {
          type: 'video',
          aspect_ratio: '9:16',
          duration: `${clampedDur}s`,
          resolution: input.resolution,
        },
      },
      { timeout: 180000 }
    );

    const videoPart = interaction.output_video;
    if (!videoPart?.data) {
      throw new Error('Video model returned no MP4 data.');
    }

    const videoUrl = saveMediaFile(Buffer.from(videoPart.data, 'base64'), 'mp4');
    return { videoUrl, provider: 'gemini-omni-1.2-flash' };
  } catch (err) {
    if (err instanceof ProviderError) throw err;
    throw classifyGeminiError(err, 'gemini-omni-1.2-flash', true);
  }
}

export async function generateMusicWithLyria(prompt: string): Promise<{
  audioUrl: string;
  provider: string;
}> {
  const ai = getAiClient();
  try {
    const response = await ai.models.generateContentStream({
      model: 'lyria-3-clip-preview',
      contents: prompt.slice(0, 500),
    });

    const audioChunks: Buffer[] = [];
    let mimeType = 'audio/mpeg';

    for await (const chunk of response) {
      const parts = chunk.candidates?.[0]?.content?.parts;
      if (!parts) continue;
      for (const part of parts) {
        if (part.inlineData?.data) {
          if (audioChunks.length === 0 && part.inlineData.mimeType) {
            mimeType = part.inlineData.mimeType;
          }
          audioChunks.push(Buffer.from(part.inlineData.data, 'base64'));
        }
      }
    }

    if (audioChunks.length === 0) {
      throw new Error('Lyria returned no audio stream.');
    }

    const ext = mimeType.includes('wav') ? 'wav' : 'mp3';
    const audioUrl = saveMediaFile(Buffer.concat(audioChunks), ext);
    return { audioUrl, provider: 'lyria-3-clip-preview' };
  } catch (err) {
    if (err instanceof ProviderError) throw err;
    throw classifyGeminiError(err, 'lyria-3-clip-preview', true);
  }
}
