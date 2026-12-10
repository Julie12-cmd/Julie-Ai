# Build & Launch AI Shorts Studio APK from GitHub

This repository includes a ready-to-run **GitHub Actions Android APK workflow** (`.github/workflows/build-android-apk.yml`) that compiles an installable Android `.apk` and publishes it automatically on **GitHub Releases** — no Android Studio installation required on your computer.

## 1. Push or Export to GitHub

Use **Export to GitHub** in Google AI Studio (or push this folder to a GitHub repository on `main`):

```bash
git init
git add .
git commit -m "AI Shorts Studio with GitHub Actions Android APK build"
git branch -M main
git remote add origin https://github.com/<YOUR_USERNAME>/<YOUR_REPO>.git
git push -u origin main
```

## 2. Automatic Build & Download APK on Android

1. Open your GitHub repository → click the **Actions** tab → select **Build & Release Android APK** (it starts automatically on push, or click **Run workflow** anytime).
2. Wait ~3–4 minutes for Gradle to finish compiling `AI-Shorts-Studio.apk`.
3. Open your repository's **Releases** page on your Android phone, download **`AI-Shorts-Studio.apk`**, tap it, allow "Install unknown apps" if prompted, and launch **AI Shorts Studio**.

## 3. Optional: Signed Production Release APK (for Google Play)

By default, the workflow builds an installable debug APK with zero setup. To automatically build a **signed release APK**, generate a keystore once and add 4 secrets under **GitHub Repo → Settings → Secrets and variables → Actions**:

```bash
keytool -genkey -v -keystore release-keystore.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload
base64 -w 0 release-keystore.jks
```

Add these 4 repository secrets:
- `ANDROID_KEYSTORE_BASE64` — base64 output of `release-keystore.jks`
- `KEYSTORE_PASSWORD` — your keystore password
- `KEY_ALIAS` — `upload`
- `KEY_PASSWORD` — your key password
