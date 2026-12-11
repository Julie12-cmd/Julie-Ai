import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = process.cwd();
const ANDROID_DIR = path.join(ROOT, 'android');
const CONFIG_PATH = path.join(ROOT, 'capacitor.config.json');
const DEFAULT_APP_NAME = 'Julie Ai';

export function patchAndroidManifest(manifestXml) {
  const requiredPermissions = [
    '<uses-permission android:name="android.permission.INTERNET" />',
    '<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />',
    '<uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />',
    '<uses-permission android:name="android.permission.READ_MEDIA_VIDEO" />',
    '<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />',
    '<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="29" />',
  ];

  const missingPermissions = requiredPermissions.filter((perm) => {
    const nameMatch = perm.match(/android:name="([^"]+)"/);
    return Boolean(nameMatch && !manifestXml.includes(nameMatch[1]));
  });

  if (missingPermissions.length === 0) {
    return manifestXml;
  }

  const block = missingPermissions.map((perm) => `    ${perm}`).join('\n');
  return manifestXml.replace(/([ \t]*)<application/, `${block}\n\n$1<application`);
}

export function patchStringsXml(stringsXml, appName = DEFAULT_APP_NAME) {
  let next = stringsXml;
  next = next.replace(
    /(<string\s+name="app_name">)[^<]*(<\/string>)/,
    `$1${appName}$2`
  );
  next = next.replace(
    /(<string\s+name="title_activity_main">)[^<]*(<\/string>)/,
    `$1${appName}$2`
  );
  return next;
}

export function patchAppBuildGradle(gradleText, hasSigningKeystore) {
  let next = gradleText;

  // Ensure versionName / versionCode bump if CI run number is provided
  const runNumber = Number(process.env.GITHUB_RUN_NUMBER || '1');
  if (Number.isFinite(runNumber) && runNumber > 0) {
    next = next.replace(/versionCode\s+\d+/, `versionCode ${runNumber}`);
    next = next.replace(/versionName\s+"[^"]+"/, `versionName "1.0.${runNumber}"`);
  }

  if (hasSigningKeystore && !next.includes('signingConfigs {')) {
    // First inject signingConfig inside buildTypes -> release { ... }
    next = next.replace(
      /(buildTypes\s*\{[\s\S]*?release\s*\{)/,
      '$1\n            signingConfig signingConfigs.release'
    );

    // Then insert signingConfigs block right before buildTypes {
    const signingBlock = `signingConfigs {
        release {
            storeFile file(System.getenv("ANDROID_KEYSTORE_PATH") ?: "release-keystore.jks")
            storePassword System.getenv("KEYSTORE_PASSWORD")
            keyAlias System.getenv("KEY_ALIAS")
            keyPassword System.getenv("KEY_PASSWORD")
        }
    }
    buildTypes {`;

    next = next.replace(/buildTypes\s*\{/, signingBlock);
  }

  return next;
}

function updateCapacitorConfig() {
  if (!fs.existsSync(CONFIG_PATH)) return;

  const parsed = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  const appName = (process.env.APP_NAME || DEFAULT_APP_NAME).trim() || DEFAULT_APP_NAME;
  parsed.appName = appName;

  // Default to bundled local webDir (dist/) so the APK never hits a remote 404.
  // Only set server.url if explicitly requested via USE_REMOTE_SERVER_URL=true + APP_URL.
  const useRemote = process.env.USE_REMOTE_SERVER_URL === 'true';
  const customUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  parsed.server = {
    ...(parsed.server || {}),
    androidScheme: 'https',
    cleartext: false,
  };
  if (useRemote && customUrl) {
    parsed.server.url = customUrl;
    console.log(`Configured Capacitor remote server.url -> ${customUrl}`);
  } else {
    delete parsed.server.url;
    console.log('Configured Capacitor to load bundled local dist/ assets (offline-safe).');
  }

  fs.writeFileSync(CONFIG_PATH, `${JSON.stringify(parsed, null, 2)}\n`, 'utf8');
}

function copyLauncherIcons() {
  const icon512 = path.join(ROOT, 'public', 'pwa-512x512.png');
  const icon192 = path.join(ROOT, 'public', 'pwa-192x192.png');
  const adaptiveFg = path.join(ROOT, 'public', 'android-icon-foreground.png');
  const resDir = path.join(ANDROID_DIR, 'app', 'src', 'main', 'res');
  if (!fs.existsSync(resDir)) return;

  const fgSource = fs.existsSync(adaptiveFg) ? adaptiveFg : icon512;

  const mipmapTargets = [
    { dir: 'mipmap-mdpi', src: icon192 },
    { dir: 'mipmap-hdpi', src: icon192 },
    { dir: 'mipmap-xhdpi', src: icon192 },
    { dir: 'mipmap-xxhdpi', src: icon512 },
    { dir: 'mipmap-xxxhdpi', src: icon512 },
  ];

  for (const target of mipmapTargets) {
    if (!fs.existsSync(target.src)) continue;
    const outDir = path.join(resDir, target.dir);
    fs.mkdirSync(outDir, { recursive: true });
    fs.copyFileSync(target.src, path.join(outDir, 'ic_launcher.png'));
    fs.copyFileSync(target.src, path.join(outDir, 'ic_launcher_round.png'));
    if (fs.existsSync(fgSource)) {
      fs.copyFileSync(fgSource, path.join(outDir, 'ic_launcher_foreground.png'));
    }
  }

  // Update dark cosmic background color for splash & adaptive icon
  const colorsXml = path.join(resDir, 'values', 'ic_launcher_background.xml');
  fs.mkdirSync(path.dirname(colorsXml), { recursive: true });
  fs.writeFileSync(
    colorsXml,
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#090517</color>\n</resources>\n`,
    'utf8'
  );
  console.log('Copied Julie Ai launcher icons & adaptive foreground.');
}

function run() {
  updateCapacitorConfig();

  if (!fs.existsSync(ANDROID_DIR)) {
    console.log('android/ directory not present yet; skipping native patching.');
    return;
  }

  const appName = (process.env.APP_NAME || DEFAULT_APP_NAME).trim() || DEFAULT_APP_NAME;

  const stringsPath = path.join(ANDROID_DIR, 'app', 'src', 'main', 'res', 'values', 'strings.xml');
  if (fs.existsSync(stringsPath)) {
    const stringsXml = fs.readFileSync(stringsPath, 'utf8');
    fs.writeFileSync(stringsPath, patchStringsXml(stringsXml, appName), 'utf8');
    console.log(`Patched strings.xml app_name -> ${appName}`);
  }

  const manifestPath = path.join(ANDROID_DIR, 'app', 'src', 'main', 'AndroidManifest.xml');
  if (fs.existsSync(manifestPath)) {
    const manifest = fs.readFileSync(manifestPath, 'utf8');
    fs.writeFileSync(manifestPath, patchAndroidManifest(manifest), 'utf8');
    console.log('Patched AndroidManifest.xml with media & network permissions.');
  }

  const gradlePath = path.join(ANDROID_DIR, 'app', 'build.gradle');
  if (fs.existsSync(gradlePath)) {
    const hasKeystore = Boolean(
      process.env.ANDROID_KEYSTORE_PATH &&
        process.env.KEYSTORE_PASSWORD &&
        process.env.KEY_ALIAS &&
        process.env.KEY_PASSWORD
    );
    const gradle = fs.readFileSync(gradlePath, 'utf8');
    fs.writeFileSync(gradlePath, patchAppBuildGradle(gradle, hasKeystore), 'utf8');
    console.log(`Patched android/app/build.gradle (release signing: ${hasKeystore}).`);
  }

  copyLauncherIcons();
}

const isDirectRun =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  run();
}
