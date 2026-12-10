import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSubtitleCues,
  detectStoryLanguage,
  estimateGenerationCredits,
  formatDurationCompact,
  formatSrtTime,
  getTotalDurationSec,
  resolveScreenForProjectStep,
  sanitizeId,
  serializeCuesToSrt,
  validateStoryInput,
} from './studioLogic';

test('detectStoryLanguage identifies Hindi Devanagari and English', () => {
  assert.equal(detectStoryLanguage('एक छोटे से गाँव में आरव नाम का लड़का रहता था।'), 'hi');
  assert.equal(detectStoryLanguage('In a misty mountain town, Aarav discovered a brass lantern.'), 'en');
});

test('validateStoryInput rejects empty/short inputs and accepts valid stories', () => {
  const invalid = validateStoryInput('A', 'Too short');
  assert.equal(invalid.valid, false);
  assert.equal(invalid.errors.length, 2);

  const valid = validateStoryInput(
    'The Brass Lantern',
    'Aarav walks across the bridge at twilight carrying a brass lantern that reveals hidden stars.'
  );
  assert.equal(valid.valid, true);
  assert.equal(valid.errors.length, 0);
});

test('estimateGenerationCredits scales with scene count, resolution, and AI clip options', () => {
  const base720 = estimateGenerationCredits({ sceneCount: 4, resolution: '720p' });
  const hd1080 = estimateGenerationCredits({ sceneCount: 4, resolution: '1080p' });
  const withVideo = estimateGenerationCredits({
    sceneCount: 4,
    resolution: '1080p',
    useAiVideoClips: true,
    useAiMusic: true,
  });

  assert.equal(base720, 14);
  assert.ok(hd1080 > base720);
  assert.ok(withVideo > hd1080);
});

test('subtitle timing, SRT formatting, and total duration math remain synchronized', () => {
  assert.equal(formatSrtTime(0), '00:00:00,000');
  assert.equal(formatSrtTime(65.5), '00:01:05,500');

  const cues = buildSubtitleCues(
    [
      { narration: 'Aarav steps onto the rainy cobblestone bridge at dusk.', durationSec: 4 },
      { narration: 'The lantern glows bright indigo in the fog.', durationSec: 4 },
    ],
    2
  );
  assert.ok(cues.length >= 2);
  assert.equal(cues[0].startSec, 2);
  assert.ok(cues[cues.length - 1].endSec <= 10.01);

  const srt = serializeCuesToSrt(cues);
  assert.match(srt, /00:00:02,000 -->/);

  const total = getTotalDurationSec([{ durationSec: 4 }, { durationSec: 5 }], true, true);
  assert.equal(total, 13);
  assert.equal(formatDurationCompact(65), '1:05');
});

test('sanitizeId and resolveScreenForProjectStep enforce valid formats and resume steps', () => {
  assert.equal(sanitizeId('../../bad$id!'), '______bad_id_');
  assert.equal(resolveScreenForProjectStep('story'), 'create_story');
  assert.equal(resolveScreenForProjectStep('scenes'), 'scenes');
  assert.equal(resolveScreenForProjectStep('export'), 'export');
});
