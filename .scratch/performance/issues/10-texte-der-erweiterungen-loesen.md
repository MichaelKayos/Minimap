---
stage: verify
---

# 10: Texte der Kern-Erweiterungen aus ihren Daten lösen

**What to build:** Wer die Liste der Kern-Erweiterungen liest, etwa für Befehle und Kürzel, lädt ihre Texte nicht mehr mit. Die Texte stehen je Erweiterung in einer eigenen Datei und in einer eigenen Liste.

**Type:** task

**Status:** needs-triage

Plan: [Einstieg der Oberfläche verkleinern](../specs/einstieg-verkleinern.md) · Entscheidungen 1

**Anforderungen:** A1, A7

Vorbereitung für 11: Allein verkleinert dieses Ticket den Einstieg noch nicht, weil der Kern-Katalog dieselben Texte lädt.

## Entwurf

- Vorbild ist `src/shared/plugins/contracts.ts`: Dort steht der Vertrag schon getrennt, damit die Oberfläche die Schemas nicht vor dem ersten Bild lädt.
- Je Erweiterung `src/shared/plugins/<id>/messages.ts`, dazu die Liste `src/shared/plugins/messages.ts`. `de/index.ts` und `en/index.ts` lesen sie von dort.
- Nutzer-Erweiterungen behalten `messages`; ihre Texte kommen aus dem Manifest.
- `src/renderer/src/extensions/core-entries.ts` liest Namen in beiden Sprachen aus der neuen Liste.
- `scripts/quality/plugin-removal.json` und das Rezept `docs/howto/neue-kern-erweiterung.md` nachführen.

## Abnahmekriterien

- [x] `src/shared/plugins/index.ts` erreicht über statische Importe kein Modul unter `src/shared/i18n/de/` oder `en/`
  - Prüfung: standard · Test über die Importe · tests/unit/shared/plugins/
  - Beleg: test · `tests/unit/shared/plugins/messages-apart.test.ts` bestanden · 9477f9015
- [x] Namen, Befehle und Einstellungen aller Kern-Erweiterungen erscheinen in beiden Sprachen wie vorher
  - Prüfung: standard · bestehende Tests des Registers und der Liste der Erweiterungen · tests/unit/shared/plugins/
  - Beleg: test · `tests/unit/shared/plugins/` bestanden · 9477f9015
- [x] Ein Textname, den zwei Erweiterungen oder eine Erweiterung und der Kern tragen, scheitert weiter
  - Prüfung: standard · bestehende Tests zu `withPlugins` und `merged` · tests/unit/shared/plugins/
  - Beleg: test · `tests/unit/shared/plugins/registry.test.ts` bestanden · 9477f9015
- [x] Eine Kern-Erweiterung lässt sich weiter entfernen
  - Prüfung: review · `npm run probe:remove -- canvas` · manual
  - Beleg: befehl · `npm run probe:remove -- canvas`: grün, keine fremde Datei bricht · 9477f9015

## Comments

- 2026-12-25, umgesetzt (`7535cd5d3`, `9477f9015`). `Entwurf grün` auf `9477f9015`. Unter Last rissen `plugin-area.test.ts` und `plugin-page-aside.test.ts` lokal ihre Hook-Frist von 10 s, auf dem Stand davor (`2651bcbfe`) genauso; in der CI bestanden.
