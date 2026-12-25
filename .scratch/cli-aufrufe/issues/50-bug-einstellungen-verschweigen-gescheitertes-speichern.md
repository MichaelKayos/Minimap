---
stage: verify
---

# 50: Bug: Einstellungen verschweigen gescheitertes Speichern

**What to build:** Jedes gescheiterte Speichern oder Zurücksetzen in „Aufruf“ und „Prompt-Texte“ steht als Wort an seiner Stelle, und die Vorschau zeigt immer das gewählte Profil.

**Type:** bug

**Status:** ready-for-agent

Aus der Architekturprüfung vom 2026-12-23 (Befund durch Lesen, vor der Änderung ein roter Test).

## Einstiegspunkte (Stand 2c058952d)

- `src/renderer/src/components/settings/ProviderCallProfiles.vue:76-88`, `ProviderCallSection.vue:37-45,84`: Ergebnis verworfen; `load()` vergleicht nur den Weg.
- `src/renderer/src/stores/prompt-texts.ts:62-73`, `src/renderer/src/components/workflow/PromptTextsTab.vue:42-72`: Ausnahme nicht abgefangen, doppeltes Laden.
- Vorhanden: `src/renderer/src/util/latest.ts`, `saved` in `src/renderer/src/stores/cli-calls.ts:27-30`.

## Abnahmekriterien

- [x] Scheitert das Zurücksetzen einer Zeile, eines Profils, aller Profile oder eines Anbieters, steht „nicht gespeichert“ dort.
  - Beleg: test · ProviderCallUnsaved.test.ts · 8937986f4
  - Prüfung: standard · Komponententest je Fall, vorher rot · manual
- [x] Eine Ausnahme beim Speichern oder Zurücksetzen eines Prompttexts wird zu `unsaved`; der Entwurf bleibt.
  - Beleg: test · prompt-texts.save.test.ts, PromptTextsTab.test.ts · 8937986f4
  - Prüfung: standard · Store- und Komponententest, vorher rot · manual
- [x] Eine späte Antwort für das vorige Profil ersetzt die Vorschau nicht.
  - Beleg: test · ProviderCallUnsaved.test.ts · 8937986f4
  - Prüfung: standard · Komponententest mit verzögerter Antwort, vorher rot · manual
- [x] Ein Helfer für „Ausnahme wird `unsaved`“; Speichern lädt die Texte einmal.
  - Beleg: test · prompt-texts.save.test.ts; orUnsaved in util/or-unsaved.ts · 8937986f4
  - Prüfung: standard · Unit-Test · manual

## Comments

- 2026-12-23 (Übergabe zur Prüfung): gebaut in 3d77d491c, 82eaf6ef4, 0b8ecb863, dbffa5950, 0f57468f4. Prüfung auf 8937986f4: CI grün (Lauf 51422134875); lokal `npm run check:push` und `npm run quality:change -- --base 0a9df5e24` grün, Lint-Regeln 1160 bestanden. E2E nur in der CI (Linux, betroffene Specs), nicht lokal. Abgehakt 4 von 4; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Nach einem gelungenen Zurücksetzen steht kein altes Fehlerwort mehr. Ausnahme: das eigene Wort des Schalters „Abgesicherter Modus“ und nicht gespeicherte Entwürfe der Zusatzfelder behalten ihres. Dabei behoben (71a08f5c6): Das Feld Zusatzargumente verfälschte Wörter mit Anführungszeichen; in der echten App mit Codex nachgeprüft.
