---
stage: verify
---

# 12: Viewports

**What to build:** An Fläche anpassen, Desktop, Tablet, Mobil und eigene Größe, die die Layoutbreite der Seite tatsächlich ändern.

**Type:** task

**Blocked by:** 10

**Status:** ready-for-agent

Bezug: [Spec](../spec.md) (S6), [Konzept](../specs/design-studio.md), [Spike 03](../research/spikes/03-webcontentsview-cdp.md) Messung 1 und „Folgen für die Tickets 09–14“.

## Abnahmekriterien

- [x] Presets und eigene Größe 320–1920 × 320–1440 wirken auf Media Queries: `innerWidth` des Gastes ist die gewählte Breite, ein Media-Query-Paar bei 600 px schaltet bei 390 und zurück bei 1245 (Fixture, E2E).
- [ ] Ist das Preset breiter als die Fläche, zeigt die skalierte Vorschau die volle Layoutbreite verkleinert (über `Emulation.setDeviceMetricsOverride` oder `setZoomFactor` am Gast) und nennt ihren Maßstab als Zahl; Media Queries sehen weiter die Preset-Breite (E2E).
- [ ] Unter Windows bei Skalierung 1 und 2 geprüft: Breite der View in DIP gleich `innerWidth`, keine unbedeckten Pixel (E2E oder Messskript); macOS misst Ticket 22.

## Comments

- 2026-12-12: nach Spikes 03–07 überarbeitet und triagiert. Breite der View = Layoutbreite ist in Spike 03 gemessen; die skalierte Vorschau (Weg über CDP-Emulation oder Zoom am Gast) ist dort nicht geprüft, der Weg wird hier gewählt und im Kommentar begründet.
- 2026-12-12: gebaut in Welle 3 (Branch feature/design-studio-12, Commits 1f7e5b04, 0a2d1c25, f3f80d1f; Merge 93e8c05f), Prüfung am Ende. Mechanismus S16: CDP Emulation.setDeviceMetricsOverride (Begründung in guest-geometry.ts). Abweichungen: neue Tabs starten mit 'An Fläche anpassen' (wie Clickdummy), hohe Vorlagen werden auch in der Höhe eingepasst statt zu scrollen. E2E geschrieben, nicht gelaufen. Offen: Einfrierdauer bei großen Vorlagen (capturePage in Layout × DPR), Mobil ohne Touch-Emulation.
- 2026-12-13: zur Prüfung (Übergabe feature/design-studio, Stand nach Merge von main #40 und #43). `npm run check`: 9992 Tests bestanden, 2 Zeitüberschreitungen unter Last (setup.test.ts, lint/typbasiert.test.ts), beide allein grün; Build, Budget und fallow grün. `npm run quality:change -- --base acf3455b`: keine neuen Befunde. E2E fake: 216 bestanden, 1 übersprungen (Canvas-Fall einmal in CI Windows 1/3 rot, lokal grün). E2E real (`--stage=real`): 31/31 vor der Politur. Politur gegen den Clickdummy bei 1280 und 1030 px (ein Primärknopf je Ansicht, Fehler rot, Dialoge einheitlich). Offen: Maßstab als Zahl nur im Komponententest geprüft, nicht im E2E; E2E erzwingt Skalierung 1; Skalierung 2 nie geprüft.
