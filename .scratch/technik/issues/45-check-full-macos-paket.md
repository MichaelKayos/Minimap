# 45: `check:full` prüft das macOS-Paket

**What to build:** `npm run check:full` baut unter macOS das Paket, prüft seinen Inhalt und startet es kurz, wie unter Windows (`check-win-package.mjs`, `smoke-win-package.mjs`).

**Type:** task

**Blocked by:** 44

**Status:** ready-for-human — braucht einen Mac (Apple silicon)

## Hintergrund

`install-app` baut das macOS-Paket und installiert es, prüft es aber nicht. 44 führt die Auswahl nach `process.platform` in `check:full` ein und macht Linux; dieses Ticket ergänzt macOS.

## Abnahmekriterien

- [ ] Paketprüfung für macOS (Inhalt der `.app`, wie unter Windows).
- [ ] Starttest für macOS.
- [ ] `check:full` nutzt beide unter macOS; die README nennt sie.
- [ ] Auf einem Mac gelaufen; das Ergebnis steht unter Comments.

## Comments

- Abgeteilt aus technik/44 bei der Triage am 2026-12-08.
- Hinweis aus 44 (2026-12-08): `scripts/check-package.mjs` wählt nach `process.platform`; für macOS fehlt dort nur ein Eintrag `darwin` mit Bau und Starttest. Der Ablauf des Starttests steht in `scripts/lib/smoke.mjs` (nachgebautes `claude`, Terminal anhängen, Beenden prüfen); Vorlage für macOS ist `smoke-linux-package.mjs` (Login-Shell: eigenes HOME/ZDOTDIR, WebGL aus).

- 2026-12-10, Hinweis aus technik/184: Das erste Kriterium ist teilweise vorbereitet. `scripts/package/check-mac-package.mjs` prüft die Fuses des Programms in `Minimap.app/Contents/MacOS`, es gibt `build:mac`, und `check-package.mjs` hat einen Eintrag `darwin` ohne Starttest. Der Rest der Inhaltsprüfung (node-pty, Lizenzen, asar), der Starttest und der Lauf auf einem Mac fehlen. Nichts abgehakt.
