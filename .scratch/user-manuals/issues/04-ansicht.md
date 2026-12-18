---
stage: build
---

# 04: Handbuch im Ribbon öffnen und Artikel auswählen

**What to build:** Der feste Eintrag über Einstellungen öffnet die abgenommene Handbuchansicht mit Startseite und aufklappbarer Artikelliste.

**Type:** task

**Blocked by:** 03

**Status:** ready-for-agent

## Ausgangslage

Vorbild sind `Reader.vue` im Clickdummy und die feste Position der Einstellungen in `frame/ribbon-entries.ts`. Das Rezept `docs/howto/ansicht-im-hauptbereich.md` beschreibt die Integration.

[Feature-Spezifikation](../spec.md) · [Abgenommener Clickdummy](../prototype/handbuch/README.md)

## Abnahmekriterien

- [ ] Das Handbuch steht in beiden Ribbon-Zuständen direkt über Einstellungen, bleibt bei Umsortierung dort und ist per Tastatur erreichbar. Die aktive Ansicht ist erkennbar.
- [ ] Die Startseite zeigt Tutorials, Anleitungen, Referenz und Erklärungen mit Leitfragen und Artikellinks. Die linke Seitenleiste gruppiert dieselben Artikel in Manifestreihenfolge und markiert die Auswahl.
- [ ] Ein Klick öffnet den gewählten Artikel im Lesebereich. Über „Handbuch“ gelangt man zurück zur Übersicht. Englisch als Ersatz ist in der Liste mit EN und am Artikel mit einem dezenten Hinweis gekennzeichnet.
- [ ] Die Ansicht lässt links Platz für die Suche und rechts für die Gliederung. Bei 700 px ist die Artikelliste eine schließbare Schublade. Beim Verkleinern bleibt der Lesebereich erreichbar.
- [ ] Komponententests prüfen Auswahl und Sprachwechsel. Neue Bedientexte stehen in beiden App-Katalogen. Die App importiert keine Dateien aus dem Clickdummy.

## Comments

- c48343282, gebaut in Welle 3, Prüfung am Ende.
- 18.12.2026 · Die angepassten Tests in 03a1e2a73 prüfen Hilfe-Symbol und feste Position des Handbuchs im Ribbon. Die Übersicht wurde in Electron bei 1280, 1030 und 700 Pixeln geprüft. [PR-Prüfungen auf 03a1e2a73](https://github.com/MichaelKayos/Minimap/actions/runs/50227744405) bestanden. Für die Prüfspalte fehlt ein erfolgreicher lokaler Lauf von `npm run check`. [Fehlerausgabe des lokalen Laufs](01-manifest.md#gemeinsames-prüfprotokoll-für-01-bis-10).
