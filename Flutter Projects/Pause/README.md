# Pause: a screen-time warning app (Flutter)

Pause shows how long you have spent in each app today, lets you set a daily limit per app,
and warns you as you get close to a limit and again when you pass it.

![The Pause demo page: the app running inside a phone frame](docs/demo.png)

One codebase, two builds:

| Build | What it does |
| --- | --- |
| **Web demo** | The same app in a phone frame, running on made-up sample data. A browser cannot read app usage. |
| **Android app** | Reads real usage from Android and sends real notifications. |

**Live demo:** https://mruneshb.github.io/Projects/Flutter%20Projects/Pause/demo/

**Android APK:** [release/pause.apk](release/pause.apk)

## The business problem

Most people underestimate how long they spend on their phone. The built-in tools either hide the numbers in settings or lock an app outright when its time is up, which is abrupt enough that people switch the feature off. What is missing is a warning that arrives early enough to act on.

A second problem is the developer's: a mobile app is hard to show. A reviewer has to install a file or sit in front of an emulator.

## The solution

- **Warn before the limit, not only at it.** Pause warns as a person approaches a limit (anywhere from 50% to 95% of it) and again when they pass it.
- **Leave the person in control.** The "time's up" card offers **5 more minutes** or **I'm done**. Nothing is locked.
- **Respect quiet hours.** No warnings during the hours a person chooses.
- **Show the pattern.** A seven-day chart per app, with the limit drawn across it.
- **Open in a browser.** The same Flutter code runs as a web demo inside a phone frame, so anyone can try the app from a link. The Android build reads real usage.

## Try the demo

1. Open the live demo link.
2. Tap **Simulate an hour**. Each tap adds an hour of phone use, spread across the sample apps.
3. Bars turn amber near a limit and red past it, and a "time's up" card offers **5 more minutes** or **I'm done**.
4. Tap an app to see its week and change its limit.

## Screens

- **Today:** a ring for total screen time and a list of apps with time used against each limit.
- **App detail:** a seven-day bar chart with the limit drawn across it, and a limit control.
- **Limits:** one limit for all apps together, plus a limit per app.
- **Warnings:** every warning raised, newest first.
- **Settings:** light or dark theme, how early to warn (50% to 95% of a limit), and quiet hours.

## How it works

| Part | Tool |
| --- | --- |
| App | Flutter 3.47, Dart 3.13, Material 3 |
| State | Riverpod (one `Notifier` holds everything the screens show) |
| Saved settings | `shared_preferences` |
| Charts | Drawn by hand with `CustomPainter`, no chart package |
| Android usage | Kotlin, `UsageStatsManager`, reached through a `MethodChannel` |
| Background check | Android `WorkManager`, about every 15 minutes |

The screens never ask where the figures come from. They read from a `UsageSource`, which has
two versions: `DemoSource` (sample data) and `AndroidSource` (real data). That is what lets the
same screens run on the web and on a phone.

## Files

| File | What it holds |
| --- | --- |
| `lib/main.dart` | App start, theme, bottom navigation, the "time's up" card |
| `lib/state.dart` | All app logic: loading, limits, when to warn, saving |
| `lib/usage_source.dart` | Sample data and the bridge to Android |
| `lib/models.dart` | Data shapes and small helpers |
| `lib/screens/` | The five screens |
| `lib/widgets/` | Ring chart, week chart, limit control |
| `android/app/src/main/kotlin/.../Usage.kt` | Reads per-app screen time from Android |
| `android/app/src/main/kotlin/.../Notifier.kt` | Sends each warning once a day |
| `android/app/src/main/kotlin/.../LimitWorker.kt` | Checks limits while the app is closed |
| `demo-page/index.html` | The phone-frame page around the web build |

## Run it

```bash
flutter pub get
flutter run -d chrome          # web, sample data
flutter run                    # Android phone or emulator, real data
```

Build the two outputs:

```bash
flutter build web --release --base-href /Projects/Flutter%20Projects/Pause/demo/app/
flutter build apk --release --split-per-abi --target-platform android-arm64
```

## On Android

The first launch asks for **usage access**. This is a special permission you switch on in the
phone's settings; Pause opens the right page. The figures never leave the phone: the app has no
internet permission of its own and no server.

## Limits

- The Android side (reading real usage, notifications, the background check) compiles but has
  **not been run on a phone or emulator**. Only the web demo has been tested.
- Today's figures are worked out from Android's app-open and app-close events. Earlier days use
  Android's daily summaries, which can be off by a few minutes around midnight.
- Android runs background checks no more often than every 15 minutes, so a warning can arrive a
  little after a limit is passed while Pause is closed.
- The APK is for 64-bit ARM phones (almost every Android phone from the last several years), Android 8 or newer.
- The APK is signed with a debug key. It installs for testing but is not a store release.
- No iOS build: iOS does not let an app read other apps' usage this way.
