import dotenv from 'dotenv';
import express from 'express';
import http from 'node:http';
import fs from 'fs';
import path from 'path';
import {
  analyzeCharacterImage,
  analyzeStoryToScenes,
  ensureStorageDirs,
  generateMusicWithLyria,
  generateSceneImage,
  generateSceneVideoWithOmni,
  generateVoiceoverAudio,
  getProviderRegistryStatus,
  MEDIA_DIR,
  ProviderError,
  saveMediaFile,
} from './server/providers/aiRegistry.ts';
import {
  cleanupTempStorage,
  enqueueVideoRender,
  getRenderJob,
  getStorageStats,
  listRenderJobs,
} from './server/videoEngine.ts';

dotenv.config();
ensureStorageDirs();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '15mb' }));

// Allow Capacitor Android APK (https://localhost / capacitor://localhost) to talk to deployed /api endpoints
app.use('/api', (req, res, next) => {
  const origin = req.headers.origin;
  if (
    origin &&
    (origin === 'https://localhost' ||
      origin === 'http://localhost' ||
      origin === 'capacitor://localhost' ||
      origin.startsWith('http://localhost:') ||
      origin.startsWith('https://localhost:'))
  ) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

function sendProviderError(res: express.Response, err: unknown) {
  if (err instanceof ProviderError) {
    res.status(err.statusCode).json({
      ok: false,
      code: err.code,
      requiresBilling: err.requiresBilling,
      error: err.message,
    });
    return;
  }
  const msg = err instanceof Error ? err.message : 'Unexpected server error';
  res.status(500).json({ ok: false, code: 'INTERNAL_ERROR', requiresBilling: false, error: msg });
}

// Health & Modular Provider Status
app.get('/api/system/providers', (_req, res) => {
  res.json({
    ok: true,
    ...getProviderRegistryStatus(),
    storage: getStorageStats(),
  });
});

app.get('/api/system/storage', (_req, res) => {
  res.json({
    ok: true,
    storage: getStorageStats(),
    recentJobs: listRenderJobs(),
  });
});

app.post('/api/system/storage/cleanup', (_req, res) => {
  const result = cleanupTempStorage(1000 * 60 * 30);
  res.json({ ok: true, ...result, storage: getStorageStats() });
});

// Safe Media Upload (JPG, PNG, WEBP up to 8MB)
app.post('/api/media/upload', (req, res) => {
  try {
    const { dataUrl } = req.body as { dataUrl?: string };
    if (typeof dataUrl !== 'string') {
      res.status(400).json({ ok: false, error: 'Missing image dataUrl.' });
      return;
    }

    const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      res.status(400).json({
        ok: false,
        error: 'Unsupported format. Upload JPG, PNG, or WEBP images only.',
      });
      return;
    }

    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 8 * 1024 * 1024) {
      res.status(413).json({ ok: false, error: 'Image exceeds 8MB limit.' });
      return;
    }

    const url = saveMediaFile(buffer, ext);
    res.json({ ok: true, url, sizeBytes: buffer.length });
  } catch (err) {
    sendProviderError(res, err);
  }
});

// Safe Media Serving (strictly confined to MEDIA_DIR)
app.get('/api/media/:filename', (req, res) => {
  const filename = req.params.filename;
  if (!/^[a-zA-Z0-9_-]+\.(jpg|png|webp|wav|mp3|mp4|srt)$/.test(filename)) {
    res.status(400).json({ ok: false, error: 'Invalid filename.' });
    return;
  }

  const resolved = path.resolve(MEDIA_DIR, filename);
  if (!resolved.startsWith(MEDIA_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ ok: false, error: 'Media asset not found.' });
    return;
  }

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  if (req.query.download === '1') {
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  }
  res.sendFile(resolved);
});

// AI Story Analysis & Storyboard Generation
app.post('/api/ai/analyze-story', async (req, res) => {
  const started = Date.now();
  try {
    const { title, rawStory, language, visualStyle, characters, maxScenes } = req.body;
    if (typeof rawStory !== 'string' || rawStory.trim().length < 20) {
      res.status(400).json({ ok: false, error: 'Story must be at least 20 characters long.' });
      return;
    }

    const result = await analyzeStoryToScenes({
      title: typeof title === 'string' && title.trim() ? title.trim().slice(0, 140) : 'Untitled Short',
      rawStory: rawStory.trim().slice(0, 12000),
      language: language === 'hi' ? 'hi' : 'en',
      visualStyle: typeof visualStyle === 'string' ? visualStyle : '3d_animated',
      characters: Array.isArray(characters) ? characters.slice(0, 6) : [],
      maxScenes: typeof maxScenes === 'number' ? maxScenes : 5,
    });

    res.json({
      ok: true,
      provider: 'gemini-4-hydrogen',
      durationMs: Date.now() - started,
      ...result,
    });
  } catch (err) {
    sendProviderError(res, err);
  }
});

// AI Character Image Vision Analysis
app.post('/api/ai/analyze-character', async (req, res) => {
  const started = Date.now();
  try {
    const { name, imageUrl, userNotes } = req.body;
    if (typeof name !== 'string' || typeof imageUrl !== 'string') {
      res.status(400).json({ ok: false, error: 'Character name and imageUrl are required.' });
      return;
    }
    const result = await analyzeCharacterImage({
      name: name.trim().slice(0, 80),
      imageUrl,
      userNotes: typeof userNotes === 'string' ? userNotes.slice(0, 500) : '',
    });
    res.json({
      ok: true,
      provider: 'gemini-4-hydrogen',
      durationMs: Date.now() - started,
      ...result,
    });
  } catch (err) {
    sendProviderError(res, err);
  }
});

// AI Voiceover Generation (Hindi & English TTS)
app.post('/api/ai/generate-voiceover', async (req, res) => {
  const started = Date.now();
  try {
    const { text, language, voiceName, styleHint } = req.body;
    if (typeof text !== 'string' || text.trim().length < 2) {
      res.status(400).json({ ok: false, error: 'Narration text is required for voiceover.' });
      return;
    }
    const result = await generateVoiceoverAudio({
      text: text.trim().slice(0, 1500),
      language: language === 'hi' ? 'hi' : 'en',
      voiceName: typeof voiceName === 'string' ? voiceName : 'Kore',
      styleHint: typeof styleHint === 'string' ? styleHint.slice(0, 200) : undefined,
    });
    res.json({
      ok: true,
      durationMs: Date.now() - started,
      ...result,
    });
  } catch (err) {
    sendProviderError(res, err);
  }
});

// AI Scene Image Generation (uses character references; surfaces billing requirement honestly)
app.post('/api/ai/generate-scene-image', async (req, res) => {
  const started = Date.now();
  try {
    const { visualPrompt, styleDirective, characterImageUrls } = req.body;
    if (typeof visualPrompt !== 'string' || visualPrompt.trim().length < 5) {
      res.status(400).json({ ok: false, error: 'Visual prompt is required.' });
      return;
    }
    const result = await generateSceneImage({
      visualPrompt: visualPrompt.trim().slice(0, 2000),
      styleDirective: typeof styleDirective === 'string' ? styleDirective.slice(0, 400) : '',
      characterImageUrls: Array.isArray(characterImageUrls) ? characterImageUrls : [],
    });
    res.json({
      ok: true,
      durationMs: Date.now() - started,
      ...result,
    });
  } catch (err) {
    sendProviderError(res, err);
  }
});

// AI Image-to-Video Clip Generation (Omni Flash; surfaces billing requirement honestly)
app.post('/api/ai/generate-scene-video', async (req, res) => {
  const started = Date.now();
  try {
    const { imageUrl, motionPrompt, resolution, durationSec } = req.body;
    if (typeof motionPrompt !== 'string' || motionPrompt.trim().length < 5) {
      res.status(400).json({ ok: false, error: 'Motion prompt is required.' });
      return;
    }
    const result = await generateSceneVideoWithOmni({
      imageUrl: typeof imageUrl === 'string' ? imageUrl : '',
      motionPrompt: motionPrompt.trim().slice(0, 1000),
      resolution: resolution === '1080p' ? '1080p' : '720p',
      durationSec: typeof durationSec === 'number' ? durationSec : 5,
    });
    res.json({
      ok: true,
      durationMs: Date.now() - started,
      ...result,
    });
  } catch (err) {
    sendProviderError(res, err);
  }
});

// AI Music Generation via Lyria (surfaces billing requirement honestly)
app.post('/api/ai/generate-music', async (req, res) => {
  const started = Date.now();
  try {
    const { prompt } = req.body;
    if (typeof prompt !== 'string' || prompt.trim().length < 5) {
      res.status(400).json({ ok: false, error: 'Music prompt is required.' });
      return;
    }
    const result = await generateMusicWithLyria(prompt.trim());
    res.json({
      ok: true,
      durationMs: Date.now() - started,
      ...result,
    });
  } catch (err) {
    sendProviderError(res, err);
  }
});

// Real FFmpeg Background MP4 Assembly
app.post('/api/video/render', (req, res) => {
  try {
    const {
      projectId,
      title,
      resolution,
      fps,
      narrationSpeed,
      musicTrack,
      customMusicUrl,
      transitionStyle,
      includeIntro,
      includeOutro,
      subtitleStyle,
      scenes,
    } = req.body;

    if (!Array.isArray(scenes) || scenes.length === 0) {
      res.status(400).json({ ok: false, error: 'At least one scene is required to render MP4.' });
      return;
    }

    const job = enqueueVideoRender({
      projectId: typeof projectId === 'string' ? projectId : 'project',
      title: typeof title === 'string' ? title.slice(0, 140) : 'AI Shorts Studio',
      resolution: resolution === '1080p' ? '1080p' : '720p',
      fps: fps === 24 ? 24 : 30,
      narrationSpeed: typeof narrationSpeed === 'number' ? narrationSpeed : 1,
      musicTrack: typeof musicTrack === 'string' ? musicTrack : 'ambient_indigo',
      customMusicUrl: typeof customMusicUrl === 'string' ? customMusicUrl : undefined,
      transitionStyle: ['fade', 'cut', 'slide', 'zoom'].includes(transitionStyle)
        ? transitionStyle
        : 'fade',
      includeIntro: Boolean(includeIntro),
      includeOutro: Boolean(includeOutro),
      subtitleStyle: ['bold_center', 'cinema_bottom', 'karaoke_highlight'].includes(subtitleStyle)
        ? subtitleStyle
        : 'cinema_bottom',
      scenes: scenes.slice(0, 20),
    });

    res.json({ ok: true, job });
  } catch (err) {
    sendProviderError(res, err);
  }
});

app.get('/api/video/jobs/:jobId', (req, res) => {
  const job = getRenderJob(req.params.jobId);
  if (!job) {
    res.status(404).json({ ok: false, error: 'Render job not found.' });
    return;
  }
  res.json({ ok: true, job });
});

async function startServer() {
  const httpServer = http.createServer(app);
  const distDir = path.resolve(process.cwd(), 'dist');
  const hasBuiltDist = fs.existsSync(path.join(distDir, 'index.html'));
  const isProduction =
    process.env.NODE_ENV === 'production' ||
    (process.env.NODE_ENV !== 'development' && hasBuiltDist);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Julie Ai server listening on http://0.0.0.0:${PORT} (production=${isProduction})`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
