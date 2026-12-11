import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractLocalAssetPath,
  isBackendConnectionError,
  normalizeBackendUrl,
  resolveMediaUrl,
} from './apiUrlLogic';

test('normalizeBackendUrl cleans Cloud Run URLs and strips accidental /api paths', () => {
  assert.deepEqual(
    normalizeBackendUrl('  ai-shorts-studio-7529.asia-east1.run.app/  '),
    { ok: true, url: 'https://ai-shorts-studio-7529.asia-east1.run.app' }
  );

  assert.deepEqual(
    normalizeBackendUrl('https://ai-shorts-studio-7529.asia-east1.run.app/api/system/providers'),
    { ok: true, url: 'https://ai-shorts-studio-7529.asia-east1.run.app' }
  );

  assert.deepEqual(normalizeBackendUrl(''), { ok: true, url: '' });

  const invalid = normalizeBackendUrl('not a url at all');
  assert.equal(invalid.ok, false);
});

test('resolveMediaUrl prefixes /api/ paths with remote backend base URL only', () => {
  const base = 'https://julie-ai-srv.asia-east1.run.app';
  assert.equal(
    resolveMediaUrl('/api/media/clip.mp4', base),
    'https://julie-ai-srv.asia-east1.run.app/api/media/clip.mp4'
  );
  assert.equal(
    resolveMediaUrl('https://julie-ai-srv.asia-east1.run.app/api/media/clip.mp4', base),
    'https://julie-ai-srv.asia-east1.run.app/api/media/clip.mp4'
  );
  assert.equal(
    resolveMediaUrl('/src/assets/images/style_anime_1796919191360.jpg', base),
    '/src/assets/images/style_anime_1796919191360.jpg'
  );
  assert.equal(resolveMediaUrl('data:image/png;base64,AAA', base), 'data:image/png;base64,AAA');
  assert.equal(resolveMediaUrl('/api/media/clip.mp4', ''), '/api/media/clip.mp4');
});

test('extractLocalAssetPath extracts safe local paths from both relative and absolute URLs', () => {
  assert.equal(extractLocalAssetPath('/api/media/abc_123.png'), '/api/media/abc_123.png');
  assert.equal(
    extractLocalAssetPath('https://julie-ai.asia-east1.run.app/api/media/abc_123.wav?download=1'),
    '/api/media/abc_123.wav'
  );
  assert.equal(
    extractLocalAssetPath('/src/assets/images/style_3d_animated_1796919190364.jpg'),
    '/src/assets/images/style_3d_animated_1796919190364.jpg'
  );
  assert.equal(extractLocalAssetPath('https://example.com/other/file.png'), null);
  assert.equal(extractLocalAssetPath(''), null);
});

test('isBackendConnectionError identifies missing or unreachable backend errors', () => {
  assert.equal(
    isBackendConnectionError(
      'Cloud AI & FFmpeg server URL is not configured yet. Open Settings -> Cloud Backend URL to connect your deployed Julie Ai server.'
    ),
    true
  );
  assert.equal(
    isBackendConnectionError(
      'Unable to reach the Julie Ai backend server. Check your internet connection or Backend URL in Settings.'
    ),
    true
  );
  assert.equal(isBackendConnectionError('Story must be at least 20 characters long.'), false);
  assert.equal(isBackendConnectionError(null), false);
});
