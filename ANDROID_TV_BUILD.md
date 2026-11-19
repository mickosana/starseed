# Building & Installing Starseed Valley on Android TV (APK)

This workspace includes a pre-configured **Capacitor Android** project (`android/`) with Android TV Leanback launcher support, D-Pad remote & USB/Bluetooth joystick routing, WebView Microphone permission handling, and optional Camera AI support.

> **Why is there no `.apk` file pre-built inside this workspace?**
> The AI Studio Node.js cloud container does not include Java JDK, the Android SDK, or Gradle. Two easy build options are included below.

---

## Option 1: Build Automatically via GitHub Actions (No Android Studio Needed)

1. Push this exported project to a GitHub repository (`main` or `master` branch).
2. Open the **Actions** tab on GitHub and run **Build Android TV APK** (or let it run on push).
3. Download **`StarseedValley-AndroidTV-debug`** from the workflow **Artifacts** section and unzip `app-debug.apk`.

---

## Option 2: Build Locally with Android Studio or Gradle

### Prerequisites
- Node.js 20+
- Java JDK 21
- Android Studio (or Android SDK command-line tools with API 34/35)

### Build Commands
```bash
npm install
npm run apk:sync
cd android
./gradlew assembleDebug
```

The compiled APK will be generated at:
`android/app/build/outputs/apk/debug/app-debug.apk`

*(Or run `npm run apk:open` to open `android/` in Android Studio and use **Build → Build Bundle(s) / APK(s) → Build APK(s)**.)*

---

## Installing on Your Android TV

1. On your Android TV, go to **Settings → Device Preferences → About** and click **Build** 7 times to enable **Developer Options**.
2. In **Developer Options**, enable **ADB Debugging** (and **Install from Unknown Sources** if installing via USB flash drive).
3. Install over Wi-Fi via ADB or copy `app-debug.apk` to a USB drive and open it with a TV file manager:
   ```bash
   adb connect <YOUR_TV_IP>:5555
   adb install -r android/app/build/outputs/apk/debug/app-debug.apk
   ```
4. Launch **Starseed Valley** from the Android TV Home / Apps row.

---

## Controls & Features Inside the TV APK

- **TV Remote & USB/Bluetooth Joystick:** Ready out of the box (D-Pad / Analog stick moves & steers, `OK` / `A` jumps or activates UI buttons, `X` / `Y` activates the microphone inside Star Gate puzzles, `LB` / `RB` replays Read Aloud, `Back` / `B` pauses or steps back).
- **Spoken Questions & Voice Answers:** Uses your Android TV's built-in Google Text-to-Speech and Speech Recognition engines automatically offline/on-device. *(If your TV lacks a built-in voice engine, optionally set `VITE_API_BASE_URL` to your hosted app URL before `npm run build` so `/api/tts` fallback works over Wi-Fi.)*
- **Optional AI Camera:** Marked optional (`required="false"`) in `AndroidManifest.xml`, so the APK installs cleanly on TVs without cameras and activates if you plug in a supported UVC USB webcam.
