<img src="public/oxblood.svg" width="96" alt="Oxblood logo: a maroon ox on black">

# Oxblood

A personal, all-in-one fitness app for Android: training, food, water, steps, sleep and cardio in one place. Everything is stored on the phone. There is no account and no server.

## Install on your phone

1. Connect the phone by USB, choose "File transfer", and copy `Oxblood.apk` into its Download folder.
2. On the phone, open it from the Files app. Allow installs from that app when Android asks, then tap Install.
3. Go back to that setting and switch it off again.
4. Open Oxblood, answer the setup questions, then switch on the four permissions.

If Android greys out "Spot my sleep" with a "Restricted setting" message, open Settings, Apps, Oxblood, tap the three dots at the top right and choose "Allow restricted settings". Then try again.

To update later, install the new APK over the old one. Your data stays.

Google plans to limit apps from unverified developers worldwide in 2027. If the phone refuses the app then, either install by USB with `adb install -r Oxblood.apk`, or switch on "Apps from unverified developers" in Developer options (one-day wait). Details: https://developer.android.com/developer-verification/guides/faq

## Security

- The app can only connect to Google's Gemini address, always encrypted, and only runs its own code.
- It has no access to contacts, messages, location, microphone, files or other apps' data. Food photos use the phone's own camera app and picker.
- Usage access is used only for screen on and off times. It is the most sensitive permission, so leave it off and type sleep in by hand if you prefer.
- Automatic cloud backup is off. The only copy of your data is the backup file you save yourself, which is not encrypted, so keep it somewhere private.
- The Gemini key is encrypted with a key held by the phone and is never part of a backup file.
- Camera photos from food scans are deleted soon after.

## Turn on the AI (free, optional)

Photo scanning, free-text food estimates and the coach chat use Google Gemini's free tier. You can say what the food is before a scan, and correct the result afterwards: in words, or by changing the name, amount and numbers yourself.

1. Go to https://aistudio.google.com/apikey and sign in.
2. Tap "Create API key" and copy it.
3. In the app: You, AI coach, paste, "Check and save".

The key is stored encrypted on the phone. Google may use what you send on the free tier to improve its products, so keep faces and private things out of food photos. The plan, workout logging, food search and all tracking work without a key.

## How it works

| Part | What it does |
|---|---|
| Steps | Counted live by the phone's own step chip. Google Play services fills in anything missed while the app was closed. Tap the number to type your own |
| Sleep | The longest stretch with the screen off at night. A short check in the middle of the night does not split it |
| Water | Daily target from your body and training, spread from waking to 90 minutes before bed. Only what you tap is counted, in the app or on a reminder |
| Calories | Mifflin-St Jeor plus activity is only the first guess. The app then learns what your body really burns from your food log, weigh-ins and activity. It needs two weeks for a first answer, checks weekly until it is sure, then on the 1st of every month. Between checks your goals stay put |
| Protein, carbs, fat | Kept strictly. Protein and fat follow your body weight, carbs fill the rest. Calories may drift by about 10% |
| Reports | At 23:59 a silent notification with what you did, what to expect and what comes next. On the last night of the month a longer one with what changed. Both work offline, without AI |
| Training | 2 to 6 days a week in six-week blocks: an easier first week, building weeks, then a deload |
| Your own days | Add, swap, remove or reorder exercises on any day. Before you save, the app shows what it does to that day and week: sets per muscle, time, recovery, sore joints. With the AI on, the coach adds its opinion |
| Progression | Add reps to the top of the range, then add weight. Later sets adjust to how the last one went |
| Form in 3D | All 77 exercises shown by a moving 3D figure, with the working muscles lit up, three tips on the body and a safety note. Works offline. YouTube is one tap away as a backup |

The sources behind the numbers are in the app under You, "The science", and in `src/lib/sources.ts`.

Reminders can arrive a few minutes late, because Android decides when to wake the app. The rest timer is exact.

## How it learns your body

Two people of the same size can burn hundreds of kcal more or less. The app compares what you ate with what your weight did, sets that against the textbook for the same steps and training, and moves towards what it saw. The more food days and weigh-ins there are, the further it moves. Half-logged days are left out, and you can leave out a day by hand.

If you already know that you eat, say, 2,200 kcal and slowly gain, tell the app under You, "How my body works". Your goals change right away.

`npm test` lets made-up people live with the app for months: some burn far less than the textbook, some far more, some log badly. On average their goals end up within 100 kcal of what they really burn. That is a test on simulated people, not a study.

## Battery

- The background job works out when a drink could next be due and sleeps until then. That is about 20 short checks a day, and none for most of the night
- An untouched page is not redrawn, apart from the clock and running timers, and pages behind other pages are not drawn at all
- The report is one exact alarm a day. It takes a few seconds and then sets the next one
- The step chip is only read live while the app is open
- The 3D figure is loaded when you open it, plays three reps at 30 frames a second, then stops. Paused, scrolled away or in the background, it draws nothing
- In a workout the screen dims after 25 seconds and may switch off after 5 minutes without a touch. The switch for it is in Reminders and sound

## Change and rebuild

Needs Node, a JDK that Gradle accepts and the Android SDK (looked up in `ANDROID_HOME`, `~/Android`, then the Android Studio default).

```powershell
npm install
npm run dev     # in the browser, add ?demo to the address for sample data
npm test
npm run apk     # builds Oxblood.apk
```

To check form by eye, run the dev server and open `/dev/forms.html?ids=bench,squat&t=0,0.5,1`, or add `&cues` to see the tips. That page is not part of the app. `npm test` checks every exercise for joint limits, hands and feet on target, nothing passing through the body, and the safety rules of the main lifts.

The first build makes a private signing key in `.aegym` (from the app's first name, AE GYM) in your home folder, outside this project. Android only installs an update signed with the same key, so keep a private copy of that folder and never share or commit it. If it is lost, save a backup in the app, uninstall, install, and restore with "I have a backup".

## Where things are

- `src/lib/science.ts` energy, macros and water
- `src/lib/body.ts` learning what your body burns
- `src/lib/reports.ts` daily and monthly reports
- `src/lib/sleep.ts` sleep from screen events (same rule in Java in `Store.java`)
- `src/train/` exercises, plan builder, changing a day (`edit.ts`), progression, cardio
- `src/form/` the 3D figure: `rig.ts` joints, `upper.ts`, `pull.ts` and `lower.ts` one function per exercise, `cues.ts` tips and safety notes, `Viewer.tsx` the screen part. `scripts/build-body.mjs` makes the body mesh `body.bin`
- `src/screens/` one file per screen
- `android/app/src/main/java/com/aegym/app/` steps, screen events, reminders, rest timer, storage
