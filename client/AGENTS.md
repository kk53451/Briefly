This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## User device isolation requirement (2026-10-26)

- Only work on Note9 SM-N960N, hardware serial `280858a469217ece`. S9+ is used by another session; never install, launch, send input, reset, or change ports on it.
- Briefly owns Metro **8781**, static preview **8780**, and a private ADB server **5038**. The shared ADB server **5037** belongs to other sessions. Never kill/restart it, run global `adb reconnect`, or terminate all adb/node/java processes.
- Use `npm run device:note -- status|connect|install|install-release|open` and `npm run start:note`; `npm run android` is also explicitly scoped. Note's Wi-Fi endpoint is local-only in `.expo/note-device.json` or `BRIEFLY_NOTE_ENDPOINT`. Validate BOTH model and hardware serial before device changes. There is no fallback to another device or ADB 5037.
- For direct commands, always use `adb -P 5038 -s <verified Note Wi-Fi endpoint> ...`. Do not use `adb -d`, automatic device selection, global port removal, or default Metro 8081. The private server disables mDNS auto-connect and excludes all USB transports with an unmatched `--one-device` filter. Never change this filter to the connected Note USB serial: USB discovery has hung this server before.
- If the Note reboots and Wi-Fi ADB needs bootstrap, only the explicitly identified Note USB transport may be used on 5037 to read its IP and run `tcpip 5556`. This never authorizes a shared server reset or changes on S9+. See README for the bootstrap sequence.
- On port conflicts or timeouts, stop the current client request and report the specific issue; do not kill unknown processes or silently select another port. Preserve concurrently edited backend/Flutter files.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
