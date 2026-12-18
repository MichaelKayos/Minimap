---
stage: verify
---
# 08: Regel für Electron-Upgrades; Fuses auch im macOS-Paket prüfen

**Früher:** `technik/184`

**What to build:** Regel für Electron-Upgrades; Fuses auch im macOS-Paket prüfen.

**Type:** task

**Blocked by:** [06](06-app-schema-statt-file.md)

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 5.4, Größe S, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 4.4; Review 8.1; infrastructure/11. **Was:** In `docs/abhaengigkeiten-aktualisieren.md`: Sicherheitsmeldungen von Electron lesen, Patches zeitnah nehmen, nie aus den drei unterstützten Hauptversionen fallen. Auf die aktuelle 45.x gehen (heute 45.5.0). `scripts/package/` prüft die Fuses auch im macOS-Paket.

## Abnahmekriterien

- [x] Die Regel steht; Electron ist auf der aktuellen 45.x, `check:full` unter Linux grün.
- [x] Das Skript für macOS ist geschrieben; sein Lauf bleibt offen für einen Mac.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 5.
- 2026-12-10, umgesetzt (Kriterien nicht abgehakt):
  - **Regel:** Abschnitt „Electron“ in `docs/abhaengigkeiten-aktualisieren.md` (Sicherheitsmeldungen lesen, Patches zeitnah, nie aus den drei unterstützten Hauptversionen fallen, Fuses im Paket prüfen).
  - **Upgrade:** Electron 45.5.0 auf 45.7.0 (exakt, `package.json`); `package-lock.json` ändert nur den Eintrag von electron (4 Zeilen). Release Notes gelesen (GitHub): 45.6.1: Backports aus ANGLE, Chromium, Dawn, dxc, leveldb, Skia, V8, Chromium 156.0.8078.129. 45.6.2: Windows, Kindprozesse mit Konsole eines abgelösten Electron ignorierten Strg+C (behoben); langsames Laden aus dem V8-Code-Cache behoben. 45.7.0: Backports aus ANGLE, Chromium, Dawn, icu, Skia, V8, WebRTC. Keine CVE-Nummern und keine ausdrücklich als Sicherheitsfehler benannten Änderungen in den Notes; die Backports aus Chromium/V8 sind der sicherheitsrelevante Teil. Zum Windows-Paket (reliability/11) stehen keine Hinweise darin. Die Seite zeigte 45.5.1 bis 45.6.0 nicht; die Notes dieser Fassungen sind nicht gelesen. Security Advisories nicht geprüft.
  - **macOS-Skript:** `scripts/package/check-mac-package.mjs` liest die Fuses aus `Minimap.app/Contents/MacOS/Minimap` (`fuseProblems`); `scripts/lib/package-check.mjs` wählt rein Skript und Programmpfad; neuer Test `tests/unit/scripts/package-check.test.ts` (3 Tests grün). Neues Skript `build:mac` (build, Lizenzen, `electron-builder --mac --arm64`, dann das Prüfskript); `check-package.mjs` hat dafür einen Eintrag `darwin` (ohne Starttest). Der echte Lauf unter macOS ist **offen für einen Mac**; hier nur gelaufen, dass das Skript ohne Paket „fehlt“ meldet.
  - **Linux:** `npm run check:full` am 2026-12-10 grün (Exit 0), Dauer 9 min 10 s (`check`, test:pty, test:web, E2E, Paketbau, Paketprüfung mit Fuses, Starttest). Nicht auf 45.6.2 zurückgegangen, nicht nötig. Zusätzlich `typecheck`, `lint` (0 Fehler, 32 Warnungen; vorher nicht gemessen) grün. Dieser Lauf schloss `npm run check` ein (Ausnahme des Pakets).
  - **Kriterien (nicht abgehakt):** 1 Regel steht, Electron 45.7.0, `check:full` unter Linux grün: erfüllt. 2 Skript geschrieben, Lauf offen für einen Mac: erfüllt.
- 2026-12-10, Koordinator, Abschluss Welle 5: beide Kriterien erfüllt; `check:full` lief auf 411b2843, danach `check` und volle E2E auf d0f3b42e grün. Toter Helfer `packageCheckScript` nach dem Review gestrichen. In die Prüfspalte.
