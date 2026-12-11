import { execFile } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import type { RenderJobStatus, SceneItem, SubtitleStyle, TransitionStyle, VideoResolution } from '../src/types/studio.ts';
import { buildSubtitleCues, serializeCuesToSrt } from '../src/utils/studioLogic.ts';
import { extractLocalAssetPath } from '../src/utils/apiUrlLogic.ts';
import { ensureStorageDirs, MEDIA_DIR, RENDER_DIR } from './providers/aiRegistry.ts';

const execFileAsync = promisify(execFile);

const renderJobs = new Map<string, RenderJobStatus>();

export interface RenderProjectInput {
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
}

export function getRenderJob(jobId: string): RenderJobStatus | undefined {
  return renderJobs.get(jobId);
}

export function listRenderJobs(): RenderJobStatus[] {
  return Array.from(renderJobs.values()).sort((a, b) => b.createdAt - a.createdAt).slice(0, 30);
}

export function getStorageStats(): {
  mediaFiles: number;
  renderFiles: number;
  totalBytes: number;
  mediaDir: string;
} {
  ensureStorageDirs();
  const scanDir = (dir: string) => {
    let count = 0;
    let bytes = 0;
    if (!fs.existsSync(dir)) return { count, bytes };
    for (const file of fs.readdirSync(dir)) {
      const full = path.join(dir, file);
      try {
        const stat = fs.statSync(full);
        if (stat.isFile()) {
          count += 1;
          bytes += stat.size;
        }
      } catch {
        // ignore transient file
      }
    }
    return { count, bytes };
  };

  const media = scanDir(MEDIA_DIR);
  const renders = scanDir(RENDER_DIR);
  return {
    mediaFiles: media.count,
    renderFiles: renders.count,
    totalBytes: media.bytes + renders.bytes,
    mediaDir: MEDIA_DIR,
  };
}

export function cleanupTempStorage(olderThanMs = 1000 * 60 * 60 * 2): { deletedFiles: number } {
  ensureStorageDirs();
  const now = Date.now();
  let deletedFiles = 0;

  for (const dir of [MEDIA_DIR, RENDER_DIR]) {
    if (!fs.existsSync(dir)) continue;
    for (const entry of fs.readdirSync(dir)) {
      const full = path.join(dir, entry);
      try {
        const stat = fs.statSync(full);
        if (now - stat.mtimeMs > olderThanMs) {
          fs.rmSync(full, { recursive: true, force: true });
          deletedFiles += 1;
        }
      } catch {
        // ignore
      }
    }
  }
  return { deletedFiles };
}

function resolveSafeInputAsset(assetUrl?: string): string | null {
  const localPath = extractLocalAssetPath(assetUrl);
  if (!localPath) return null;
  if (localPath.startsWith('/api/media/')) {
    const filename = path.basename(localPath);
    if (!/^[a-zA-Z0-9._-]+$/.test(filename)) return null;
    const full = path.resolve(MEDIA_DIR, filename);
    if (full.startsWith(MEDIA_DIR + path.sep) && fs.existsSync(full)) return full;
  }
  if (localPath.startsWith('/src/assets/images/')) {
    const base = path.resolve(process.cwd(), 'src/assets/images');
    const filename = path.basename(localPath);
    if (!/^[a-zA-Z0-9._-]+$/.test(filename)) return null;
    const full = path.resolve(base, filename);
    if (full.startsWith(base + path.sep) && fs.existsSync(full)) return full;
  }
  return null;
}

async function runFfmpeg(args: string[]): Promise<void> {
  await execFileAsync('ffmpeg', ['-y', ...args], { maxBuffer: 1024 * 1024 * 10, timeout: 120000 });
}

async function generateStudioMusicBed(trackId: string, durationSec: number, outPath: string): Promise<boolean> {
  if (!trackId || trackId === 'none') return false;

  const exprMap: Record<string, string> = {
    ambient_indigo:
      '0.16*sin(2*PI*220*t)+0.11*sin(2*PI*277.18*t)+0.10*sin(2*PI*329.63*t)*sin(PI*t/4)',
    warm_acoustic:
      '0.14*sin(2*PI*261.63*t)*exp(-mod(t,1.5)*1.4)+0.12*sin(2*PI*329.63*t)*exp(-mod(t+0.5,1.5)*1.4)+0.10*sin(2*PI*392*t)',
    cinematic_pulse:
      '0.18*sin(2*PI*110*t)*(0.5+0.5*sin(2*PI*2*t))+0.10*sin(2*PI*164.81*t)+0.08*sin(2*PI*220*t)',
    gentle_lofi:
      '0.14*sin(2*PI*196*t)+0.10*sin(2*PI*246.94*t)+0.09*sin(2*PI*293.66*t)*sin(2*PI*0.5*t)',
  };

  const expr = exprMap[trackId] || exprMap.ambient_indigo;
  await runFfmpeg([
    '-f',
    'lavfi',
    '-i',
    `aevalsrc=${expr}:s=44100:d=${Math.max(4, durationSec)}`,
    '-af',
    'lowpass=f=1800,volume=0.22,afade=t=in:d=1.2,afade=t=out:st=' +
      Math.max(1, durationSec - 1.5) +
      ':d=1.5',
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    outPath,
  ]);
  return true;
}

async function renderSolidCard(
  outPath: string,
  width: number,
  height: number,
  fps: number,
  durationSec: number,
  bgHex: string
): Promise<void> {
  await runFfmpeg([
    '-f',
    'lavfi',
    '-i',
    `color=c=${bgHex}:s=${width}x${height}:d=${durationSec}:r=${fps}`,
    '-vf',
    `fade=t=in:st=0:d=0.4,fade=t=out:st=${Math.max(0.5, durationSec - 0.4)}:d=0.4`,
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-preset',
    'veryfast',
    outPath,
  ]);
}

async function renderSceneSegment(
  scene: SceneItem,
  outPath: string,
  width: number,
  height: number,
  fps: number,
  transitionStyle: TransitionStyle
): Promise<void> {
  const duration = Math.max(2, Math.min(12, Math.round(scene.durationSec || 4)));
  const videoFile = resolveSafeInputAsset(scene.videoUrl);

  if (videoFile) {
    await runFfmpeg([
      '-i',
      videoFile,
      '-t',
      String(duration),
      '-vf',
      `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},fps=${fps},fade=t=in:st=0:d=0.35,fade=t=out:st=${Math.max(0.4, duration - 0.35)}:d=0.35`,
      '-an',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-preset',
      'veryfast',
      outPath,
    ]);
    return;
  }

  const imageFile =
    resolveSafeInputAsset(scene.imageUrl) ||
    resolveSafeInputAsset('/src/assets/images/style_3d_animated_1796919190364.jpg');

  if (!imageFile) {
    await renderSolidCard(outPath, width, height, fps, duration, '0x141826');
    return;
  }

  const totalFrames = duration * fps;
  let zoomExpr = `min(zoom+0.0008,1.12)`;
  let xExpr = `iw/2-(iw/zoom/2)`;
  let yExpr = `ih/2-(ih/zoom/2)`;

  if (scene.cameraMotion === 'zoom_out') {
    zoomExpr = `if(lte(on,1),1.12,max(1.0,zoom-0.0008))`;
  } else if (scene.cameraMotion === 'pan_left') {
    zoomExpr = `1.08`;
    xExpr = `(iw-iw/zoom)*(1-on/${totalFrames})`;
  } else if (scene.cameraMotion === 'pan_right') {
    zoomExpr = `1.08`;
    xExpr = `(iw-iw/zoom)*(on/${totalFrames})`;
  } else if (scene.cameraMotion === 'static') {
    zoomExpr = `1.02`;
  }

  const fadeFilter =
    transitionStyle === 'cut'
      ? ''
      : `,fade=t=in:st=0:d=0.3,fade=t=out:st=${Math.max(0.4, duration - 0.3)}:d=0.3`;

  const vf =
    `scale=${width * 2}:${height * 2}:force_original_aspect_ratio=increase,` +
    `crop=${width * 2}:${height * 2},` +
    `zoompan=z='${zoomExpr}':x='${xExpr}':y='${yExpr}':d=${totalFrames}:s=${width}x${height}:fps=${fps}` +
    fadeFilter;

  await runFfmpeg([
    '-loop',
    '1',
    '-i',
    imageFile,
    '-t',
    String(duration),
    '-vf',
    vf,
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-preset',
    'veryfast',
    outPath,
  ]);
}

async function buildAudioTrack(
  workDir: string,
  input: RenderProjectInput,
  totalDurationSec: number
): Promise<string> {
  const voiceSegmentPaths: string[] = [];
  const safeSpeed = Math.max(0.7, Math.min(1.5, Number(input.narrationSpeed) || 1.0));

  if (input.includeIntro) {
    const introSilence = path.join(workDir, 'voice_intro.wav');
    await runFfmpeg([
      '-f',
      'lavfi',
      '-i',
      'anullsrc=r=44100:cl=stereo',
      '-t',
      '2',
      '-c:a',
      'pcm_s16le',
      introSilence,
    ]);
    voiceSegmentPaths.push(introSilence);
  }

  for (let i = 0; i < input.scenes.length; i++) {
    const scene = input.scenes[i];
    const dur = Math.max(2, Math.min(12, Math.round(scene.durationSec || 4)));
    const segOut = path.join(workDir, `voice_${i}.wav`);
    const audioFile = resolveSafeInputAsset(scene.audioUrl);

    if (audioFile) {
      await runFfmpeg([
        '-i',
        audioFile,
        '-af',
        `atempo=${safeSpeed},apad=whole_dur=${dur}`,
        '-t',
        String(dur),
        '-ar',
        '44100',
        '-ac',
        '2',
        '-c:a',
        'pcm_s16le',
        segOut,
      ]);
    } else {
      await runFfmpeg([
        '-f',
        'lavfi',
        '-i',
        'anullsrc=r=44100:cl=stereo',
        '-t',
        String(dur),
        '-c:a',
        'pcm_s16le',
        segOut,
      ]);
    }
    voiceSegmentPaths.push(segOut);
  }

  if (input.includeOutro) {
    const outroSilence = path.join(workDir, 'voice_outro.wav');
    await runFfmpeg([
      '-f',
      'lavfi',
      '-i',
      'anullsrc=r=44100:cl=stereo',
      '-t',
      '2',
      '-c:a',
      'pcm_s16le',
      outroSilence,
    ]);
    voiceSegmentPaths.push(outroSilence);
  }

  const voiceListPath = path.join(workDir, 'voice_concat.txt');
  fs.writeFileSync(
    voiceListPath,
    voiceSegmentPaths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n')
  );
  const voiceCombined = path.join(workDir, 'voice_combined.wav');
  await runFfmpeg([
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    voiceListPath,
    '-c:a',
    'pcm_s16le',
    voiceCombined,
  ]);

  const musicOut = path.join(workDir, 'music_bed.m4a');
  const customMusicPath = resolveSafeInputAsset(input.customMusicUrl);
  let hasMusic = false;

  if (customMusicPath) {
    await runFfmpeg([
      '-stream_loop',
      '-1',
      '-i',
      customMusicPath,
      '-t',
      String(totalDurationSec),
      '-af',
      'volume=0.22',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      musicOut,
    ]);
    hasMusic = true;
  } else {
    hasMusic = await generateStudioMusicBed(input.musicTrack, totalDurationSec, musicOut);
  }

  const finalAudio = path.join(workDir, 'final_mix.m4a');
  if (hasMusic) {
    await runFfmpeg([
      '-i',
      voiceCombined,
      '-i',
      musicOut,
      '-filter_complex',
      '[0:a]volume=1.0[v];[1:a]volume=0.35[m];[v][m]amix=inputs=2:duration=first:dropout_transition=2[out]',
      '-map',
      '[out]',
      '-c:a',
      'aac',
      '-b:a',
      '160k',
      finalAudio,
    ]);
  } else {
    await runFfmpeg(['-i', voiceCombined, '-c:a', 'aac', '-b:a', '160k', finalAudio]);
  }

  return finalAudio;
}

export function enqueueVideoRender(input: RenderProjectInput): RenderJobStatus {
  ensureStorageDirs();
  const jobId = `job_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const now = Date.now();

  const job: RenderJobStatus = {
    jobId,
    projectId: input.projectId,
    stage: 'queued',
    progress: 5,
    message: 'Render job queued in background worker',
    createdAt: now,
    updatedAt: now,
  };
  renderJobs.set(jobId, job);

  // Fire and forget background pipeline with safe cleanup
  void processRenderJob(jobId, input);
  return job;
}

function updateJob(jobId: string, patch: Partial<RenderJobStatus>) {
  const existing = renderJobs.get(jobId);
  if (!existing) return;
  renderJobs.set(jobId, { ...existing, ...patch, updatedAt: Date.now() });
}

async function processRenderJob(jobId: string, input: RenderProjectInput) {
  const workDir = path.resolve(RENDER_DIR, `work_${jobId}`);
  fs.mkdirSync(workDir, { recursive: true });

  try {
    const width = input.resolution === '1080p' ? 1080 : 720;
    const height = input.resolution === '1080p' ? 1920 : 1280;
    const fps = input.fps === 24 || input.fps === 30 ? input.fps : 30;

    updateJob(jobId, {
      stage: 'preparing_media',
      progress: 15,
      message: `Preparing ${input.scenes.length} vertical 9:16 scenes (${width}x${height} @ ${fps}fps)`,
    });

    const segmentFiles: string[] = [];

    if (input.includeIntro) {
      const introFile = path.join(workDir, 'seg_intro.mp4');
      await renderSolidCard(introFile, width, height, fps, 2, '0x0E1222');
      segmentFiles.push(introFile);
    }

    updateJob(jobId, {
      stage: 'animating_scenes',
      progress: 30,
      message: 'Animating scene frames with camera motion and transitions',
    });

    for (let i = 0; i < input.scenes.length; i++) {
      const segFile = path.join(workDir, `seg_${i}.mp4`);
      await renderSceneSegment(input.scenes[i], segFile, width, height, fps, input.transitionStyle);
      segmentFiles.push(segFile);
      const pct = 30 + Math.round(((i + 1) / Math.max(1, input.scenes.length)) * 30);
      updateJob(jobId, {
        progress: pct,
        message: `Rendered scene ${i + 1} of ${input.scenes.length}`,
      });
    }

    if (input.includeOutro) {
      const outroFile = path.join(workDir, 'seg_outro.mp4');
      await renderSolidCard(outroFile, width, height, fps, 2, '0x0E1222');
      segmentFiles.push(outroFile);
    }

    const concatListPath = path.join(workDir, 'video_concat.txt');
    fs.writeFileSync(
      concatListPath,
      segmentFiles.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n')
    );

    const silentVideoPath = path.join(workDir, 'video_silent.mp4');
    await runFfmpeg([
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      concatListPath,
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-preset',
      'veryfast',
      silentVideoPath,
    ]);

    const totalDurationSec =
      input.scenes.reduce((acc, s) => acc + Math.max(2, Math.min(12, Math.round(s.durationSec || 4))), 0) +
      (input.includeIntro ? 2 : 0) +
      (input.includeOutro ? 2 : 0);

    updateJob(jobId, {
      stage: 'mixing_audio',
      progress: 72,
      message: 'Synchronizing AI voiceovers and mixing background soundtrack',
    });

    const audioMixPath = await buildAudioTrack(workDir, input, totalDurationSec);

    updateJob(jobId, {
      stage: 'generating_subtitles',
      progress: 84,
      message: 'Synchronizing captions and generating SRT subtitle track',
    });

    const cues = buildSubtitleCues(input.scenes, input.includeIntro ? 2 : 0);
    const srtContent = serializeCuesToSrt(cues);
    const srtFilename = `${jobId}.srt`;
    const srtPublicPath = path.resolve(MEDIA_DIR, srtFilename);
    fs.writeFileSync(srtPublicPath, srtContent, 'utf-8');

    updateJob(jobId, {
      stage: 'encoding_mp4',
      progress: 92,
      message: 'Encoding final 9:16 H.264 MP4 export',
    });

    const mp4Filename = `${jobId}.mp4`;
    const mp4PublicPath = path.resolve(MEDIA_DIR, mp4Filename);

    // Attempt burn-in subtitles if cues exist; fall back cleanly to unburned mux if libass is missing
    const marginV = input.subtitleStyle === 'bold_center' ? 140 : 48;
    const fontSize = input.resolution === '1080p' ? 22 : 16;
    const escapedSrt = srtPublicPath.replace(/\\/g, '/').replace(/:/g, '\\:');

    try {
      if (cues.length > 0) {
        await runFfmpeg([
          '-i',
          silentVideoPath,
          '-i',
          audioMixPath,
          '-vf',
          `subtitles='${escapedSrt}':force_style='FontSize=${fontSize},PrimaryColour=&H00FFFFFF,OutlineColour=&H00090B12,Outline=2,Shadow=1,Alignment=2,MarginV=${marginV}'`,
          '-c:v',
          'libx264',
          '-pix_fmt',
          'yuv420p',
          '-preset',
          'fast',
          '-crf',
          '23',
          '-c:a',
          'aac',
          '-movflags',
          '+faststart',
          '-shortest',
          mp4PublicPath,
        ]);
      } else {
        throw new Error('No subtitle cues');
      }
    } catch {
      await runFfmpeg([
        '-i',
        silentVideoPath,
        '-i',
        audioMixPath,
        '-c:v',
        'copy',
        '-c:a',
        'aac',
        '-movflags',
        '+faststart',
        '-shortest',
        mp4PublicPath,
      ]);
    }

    const stat = fs.statSync(mp4PublicPath);
    updateJob(jobId, {
      stage: 'completed',
      progress: 100,
      message: 'MP4 video export ready for preview and download',
      outputUrl: `/api/media/${mp4Filename}`,
      srtUrl: `/api/media/${srtFilename}`,
      fileSizeBytes: stat.size,
      durationSec: totalDurationSec,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'FFmpeg rendering failed';
    updateJob(jobId, {
      stage: 'failed',
      progress: 0,
      message: 'Video assembly failed. You can retry the render.',
      error: msg.slice(0, 400),
    });
  } finally {
    try {
      fs.rmSync(workDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup errors
    }
  }
}
