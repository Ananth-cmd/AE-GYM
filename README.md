# AE GYM

A personal, all-in-one fitness app for Android: training, food, water, steps, sleep and cardio in one place. Everything is stored on the phone. There is no account and no server.

## Install on your phone

1. Copy `AE-GYM.apk` to the phone (USB, Google Drive or a message to yourself).
2. Open it there and allow installs from that app when Android asks.
3. Open AE GYM, answer the setup questions, then switch on the four permissions.

If Android greys out "Spot my sleep" with a "Restricted setting" message, open Settings, Apps, AE GYM, tap the three dots at the top right and choose "Allow restricted settings". Then try again.

To update later, install the new APK over the old one. Your data stays.

## Turn on the AI (free, optional)

Photo scanning, free-text food estimates and the coach chat use Google Gemini's free tier.

1. Go to https://aistudio.google.com/apikey and sign in.
2. Tap "Create API key" and copy it.
3. In the app: You, AI coach, paste, "Check and save".

The key is stored encrypted on the phone. Google may use what you send on the free tier to improve its products, so keep faces and private things out of food photos. The plan, workout logging, food search and all tracking work without a key.

## How it works

| Part | What it does |
|---|---|
| Steps | Read from the phone's own counter through Google Play services, with the hardware sensor as backup |
| Sleep | The longest stretch with the screen off at night. A short check in the middle of the night does not split it |
| Water | Daily target from your body and training, spread from waking to 90 minutes before bed |
| Calories | Mifflin-St Jeor plus activity at first, then corrected from your own weight trend and food log |
| Training | 2 to 6 days a week in six-week blocks: an easier first week, building weeks, then a deload |
| Progression | Add reps to the top of the range, then add weight. Later sets adjust to how the last one went |

The sources behind the numbers are in the app under You, "The science", and in `src/lib/sources.ts`.

Background reminders are checked about every 15 minutes, so they can arrive a little late. The rest timer is exact.

## Change and rebuild

Needs Node, a JDK that Gradle accepts and the Android SDK (looked up in `ANDROID_HOME`, `~/Android`, then the Android Studio default).

```powershell
npm install
npm run dev     # in the browser, add ?demo to the address for sample data
npm test
npm run apk     # builds AE-GYM.apk
```

The APK is signed with this computer's Android debug key (`~/.android/debug.keystore`). Android only installs an update signed with the same key, so on another computer copy that file over first. Otherwise save a backup in the app, uninstall, install, and restore with "I have a backup".

## Where things are

- `src/lib/science.ts` energy, macros and water
- `src/lib/sleep.ts` sleep from screen events (same rule in Java in `Store.java`)
- `src/train/` exercises, plan builder, progression, cardio
- `src/screens/` one file per screen
- `android/app/src/main/java/com/aegym/app/` steps, screen events, reminders, rest timer, storage
