import test from 'node:test';
import assert from 'node:assert/strict';
import { patchAndroidManifest, patchAppBuildGradle } from './configure-android.mjs';

test('patchAndroidManifest injects required Android media and internet permissions without duplicates', () => {
  const baseManifest = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-permission android:name="android.permission.INTERNET" />
    <application android:label="AI Shorts Studio"></application>
</manifest>`;

  const patched = patchAndroidManifest(baseManifest);
  assert.match(patched, /READ_MEDIA_IMAGES/);
  assert.match(patched, /READ_MEDIA_VIDEO/);
  assert.match(patched, /ACCESS_NETWORK_STATE/);
  // INTERNET should remain deduplicated (exactly one occurrence)
  assert.equal((patched.match(/android\.permission\.INTERNET/g) || []).length, 1);
});

test('patchAppBuildGradle applies CI version code and release signing config when keystore is present', () => {
  process.env.GITHUB_RUN_NUMBER = '12';
  const baseGradle = `android {
    defaultConfig {
        versionCode 1
        versionName "1.0"
    }
    buildTypes {
        release {
            minifyEnabled false
        }
    }
}`;

  const signedGradle = patchAppBuildGradle(baseGradle, true);
  assert.match(signedGradle, /versionCode 12/);
  assert.match(signedGradle, /versionName "1\.0\.12"/);
  assert.match(signedGradle, /signingConfigs \{/);
  assert.match(signedGradle, /signingConfig signingConfigs\.release/);
});
