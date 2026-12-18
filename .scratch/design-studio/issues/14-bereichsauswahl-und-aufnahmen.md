---
stage: verify
---

# 14: Bereich markieren und Aufnahmen

**What to build:** Rechteck auf eingefrorener Aufnahme ziehen oder als Zahlen eingeben; Aufnahmen lokal in den App-Daten (S6).

**Type:** task

**Blocked by:** 10, 12

**Status:** ready-for-agent

Bezug: [Spec](../spec.md) (S6, S7), [Konzept](../specs/design-studio.md), [Spike 03](../research/spikes/03-webcontentsview-cdp.md) Messungen 2 und 3.

## Abnahmekriterien

- [x] Aufnahme nur bei sichtbarer View (`Page.captureScreenshot` mit `clip` oder `capturePage`); im eingefrorenen Zustand wird aus dem Bild von `freeze` geschnitten; bei verborgener View kein CDP-Screenshot (`hidden`).
- [x] Das Bild ist in Gerätepixeln (Skalierung 2 → doppelte Kantenlänge) und trägt Dokumentgeneration, Viewport und Skalierung.
- [ ] Ausschnitt stimmt mit der Vorschau überein, getrennt geprüft bei Bildschirm-Skalierung 1 und 1,5 und bei App-Zoom 1 und 1,5 (Windows, E2E mit Passmarken).
- [x] Eingabe x/y/Breite/Höhe mit Vorschau, Mindestgröße 8 × 8.
- [x] Aufnahmen höchstens 2 MiB, 100 MiB je Umgebung; nie unter `.minimap/`; in eingecheckten Dateien steht keine Aufnahme-ID (S7).

## Comments

- 2026-12-12: nach Spikes 03–07 überarbeitet und triagiert. Aus Spike 03: Aufnahme vor dem Verbergen, `Page.captureScreenshot` hängt bei verborgener View; die Skalierung 1,5 ist dort nur erzwungen (`--force-device-scale-factor`) gemessen, auf etwa 1 DIP genau.
- 2026-12-12: gebaut in Welle 4 (Branch feature/design-studio-13, Commits 80931efd, 4a3302f4), Prüfung am Ende. Aufnahmen unter userData studio-captures/<sha256>/. Offen: Aufnahme unter verkleinerter Vorlage unter Geräteauflösung, Skalierung 1,5 nur über MINIMAP_E2E_SCALE; abgebrochener Kommentar (15) lässt die Aufnahme liegen. E2E geschrieben, nicht gelaufen.
- 2026-12-13: zur Prüfung (Übergabe feature/design-studio, Stand nach Merge von main #40 und #43). `npm run check`: 9992 Tests bestanden, 2 Zeitüberschreitungen unter Last (setup.test.ts, lint/typbasiert.test.ts), beide allein grün; Build, Budget und fallow grün. `npm run quality:change -- --base acf3455b`: keine neuen Befunde. E2E fake: 216 bestanden, 1 übersprungen (Canvas-Fall einmal in CI Windows 1/3 rot, lokal grün). E2E real (`--stage=real`): 31/31 vor der Politur. Politur gegen den Clickdummy bei 1280 und 1030 px (ein Primärknopf je Ansicht, Fehler rot, Dialoge einheitlich). Offen: Skalierung 1,5 nur per MINIMAP_E2E_SCALE, läuft nie.
