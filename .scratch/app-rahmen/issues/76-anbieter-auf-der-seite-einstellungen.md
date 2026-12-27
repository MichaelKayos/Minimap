---
stage: verify
references:
  - .scratch/app-rahmen/specs/seitenleiste.md
  - .scratch/app-rahmen/issues/75-seite-einstellungen.md
---

# 76: Anbieter auf der Seite Einstellungen

**What to build:** Die Felder des Dialogs „Anbieter“ ziehen als Gruppe „Anbieter“ auf die Seite Einstellungen, mit Speichern, Prüfung auf Änderungen aus einem anderen Fenster und Rückfrage beim Abschalten wie im Dialog. Der Dialog und das Zahnrad der Titelzeile entfallen; jede Stelle, die heute den Dialog öffnet, öffnet die Seite bei der Gruppe Anbieter.

**Type:** task

**Blocked by:** 75

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/seitenleiste.md`](../specs/seitenleiste.md), Entscheidungen 19, 20 und 25. Stand 2026-12-14:

- Die Anbieter stehen **nicht** in `SETTINGS`: `ProviderPreferences` (`src/shared/provider-settings.ts`: `primary`, `remember`, `direct`, `disabled`, `folder`, `policy`, `file`) liest und schreibt der Hauptprozess über `api.providers.preferences` und `api.providers.savePreferences` (Store `stores/provider-settings.ts`, `load`, `save`, `current`, `choices`, `supportsDirect`).
- Der Dialog ist `components/dialogs/SessionPreferences.vue` (149 Zeilen, Titel „Anbieter“, Wörter `i18n/*/provider-settings.ts`, Stil `provider-preferences.css`). Er lädt beim Öffnen einen Entwurf (`draft`, mit `expected` für die Prüfung `stale`) und speichert erst mit „Speichern“ (`t.sessionDialogs.newSession.native.save`); „Überspringen“ (`skip`) schließt ohne Speichern. Vor dem Speichern fragt er, wenn eine Installation abgeschaltet oder `direct` ausgeschaltet wird (`confirmation`, `confirm`), und noch einmal, wenn der Hauptprozess `confirm-disable` meldet; `stale`, `invalid-options` und andere Fehler zeigt er als `role="alert"`. Nach dem Speichern schreibt er `providerActions` (`settings.set`).
- Inhalt des Dialogs:
  - `components/dialogs/ProviderDefaults.vue`: Abschnitt „Vorgaben“ mit zwei Auswahlfeldern nebeneinander, „Für alle Ordner“ (`global`, `draft.primary`) und „Für diesen Ordner“ (`folder`, `draft.folder`, erste Wahl „Globale Vorgabe“ = `null`), darunter „Letzte Auswahl pro Ordner merken“ (`remember`) und, aufklappbar, „Tastenkürzel“ (`providerActions` je `providerSlots`, Wahl auch `dialog` und `settings`).
  - Abschnitt „Installationen“: je Installation ein Schalter (`disabled`), „Codex im Terminal · Experimentell“ (`direct`, nur mit `supportsDirect`), `ProviderConnections.vue` (mit `ProviderExecutable.vue`) und `ProviderDiagnostics.vue`; diese prüfen und melden ab, ohne den Entwurf.
  - Abschnitt „Regeln für diesen Ordner“ (`trust`): `policy` mit `managed`, `trusted`, `readOnly`, `automation`, `handoffs`.
  - Über den Abschnitten der Hinweissatz `notice` („Auch ohne Installation kannst du Dateien und Board öffnen.“), unter den Vorgaben die Beschreibung des gewählten Ziels (`role="status"`).
- Ein Schalter „Für alle Ordner | Für diesen Ordner“ steht nicht im Dialog; die Trennung sind die beiden Felder in `ProviderDefaults.vue` und der Abschnitt „Regeln für diesen Ordner“.
- `stale` lautet heute „… Schließe diesen Dialog und öffne ihn erneut, um die aktuellen Regeln zu laden.“ und passt auf der Seite nicht.
- Wer den Dialog öffnet:
  - `components/frame/TitleBar.vue`: Zahnrad `button.provider-settings` (`AppIcon name="settings"`, `aria-haspopup="dialog"`), nur mit offener Umgebung.
  - `components/sessions/OverviewTop.vue`: Knopf `button.preferences` über dem Raster.
  - `components/sessions/ProviderQuickStart.vue`: Menüpunkt (`manage()`).
  - `components/dialogs/SessionTargetChoice.vue`: Zahnrad neben der Session-Art im Dialog „Neue Session“ (`NewSessionDialog.vue`); nach dem Schließen meldet es `reload`, und der Dialog lädt die Ziele neu.
  - `components/dialogs/EnvironmentDialogs.vue`: Schnellstart-Platz mit der Aktion `settings` (`run(slot)`, `providerActions`).
- Tests, die den Dialog einhängen oder öffnen: `tests/unit/renderer/src/components/dialogs/SessionPreferences.test.ts`, `NewSessionDialog.native.test.ts` (hängt `SessionPreferences.vue` direkt ein), `tests/unit/renderer/src/components/frame/TitleBar.test.ts` (`button.provider-settings`), `EnvironmentView.keys.test.ts` (Schnellstart), `tests/web/native-overview.web.mjs` und `native-worktree.web.mjs` (`.title-bar .provider-settings`, `dialog.preferences`).
- Nicht verwechseln: `SessionPreferences` in `src/main/ports/claude-data.ts` (und `app-parts.ts`, `session-parts.ts`) ist ein Port des Hauptprozesses und bleibt.

## Was gebaut wird

1. **Gruppe „Anbieter“** (`providers`) auf der Seite aus 75, zwischen Dokumente und Dieser Ordner, mit `h2` „Anbieter“ (`providerSettings.title`), auch in der Gliederung der Seitenleiste. Die Gruppe enthält alles aus dem Dialog außer `notice` und „Überspringen“: oben die Vorgaben mit „Für alle Ordner“ und „Für diesen Ordner“ wie in `ProviderDefaults.vue` (Entscheidung 25), dann Tastenkürzel, Installationen mit Verbindungen und Diagnose, Regeln für diesen Ordner. Die Logik von Laden, Entwurf und Speichern zieht aus `SessionPreferences.vue` in ein Composable (etwa `composables/use-provider-draft.ts`), die Abschnitte bleiben Komponenten.
2. **Speichern** wie im Dialog: „Speichern“ am Ende der Gruppe, Rückfrage beim Abschalten mit `confirmation`, `confirm` und Abbrechen, `confirm-disable` des Hauptprozesses führt zur selben Rückfrage, `stale` und `invalid-options` als `role="alert"`. Nach dem Speichern bleibt die Seite stehen, der Entwurf wird mit dem gespeicherten Stand neu angelegt. `stale` bekommt einen neuen Text für die Seite (de und en, ohne „Dialog“) und daneben „Neu laden“ (vorhandenes Wort, etwa `browser.reload`), das den Entwurf neu lädt.
3. **Ungespeicherter Entwurf:** Verlässt der Nutzer die Seite, fällt der Entwurf ohne Rückfrage weg, wie heute „Überspringen“ (Vorgabe des Leiters, die Antworten sagen dazu nichts).
4. **Dialog entfällt:** `SessionPreferences.vue` und alles, was nur er nutzt, fallen weg, ebenso die Katalogwörter `notice` und `skip`, wenn sie sonst niemand nutzt (fallow). `ProviderDefaults.vue`, `ProviderConnections.vue`, `ProviderExecutable.vue`, `ProviderDiagnostics.vue` und `provider-preferences.css` ziehen zur Seite (etwa nach `components/settings/`) oder bleiben, wo sie sind; kein toter Code.
5. **Neue Ziele der Stellen** (Entscheidung 19), alle über den Sprung aus 75 mit `providers`:
   - `OverviewTop.vue`, `ProviderQuickStart.vue`, Aktion `settings` in `EnvironmentDialogs.vue`: öffnen die Seite bei Anbieter.
   - `SessionTargetChoice.vue`: schließt den Dialog „Neue Session“ wie Abbrechen und öffnet die Seite bei Anbieter (Vorgabe des Leiters, die Antworten sagen dazu nichts); `reload` und `@reload` in `NewSessionDialog.vue` fallen weg, wenn sie sonst niemand braucht.
   - Kein Knopf trägt mehr `aria-haspopup="dialog"` für dieses Ziel. Der Wert `settings` in `providerActions` bleibt (gespeicherte Belegungen gelten weiter) und heißt im Auswahlfeld weiter „Anbieter“.
6. **Zahnrad der Titelzeile entfällt** (Entscheidung 20): `button.provider-settings` und sein Dialog in `TitleBar.vue`. Der Weg zu den Anbietern ist das Ribbon („Einstellungen“), „Gehe zu“ und die Suche.
7. **Doku:** `docs/user-flows.md` und andere Stellen in `docs/`, die Dialog oder Zahnrad nennen.

## Abnahmekriterien

- [x] Die Gruppe Anbieter zeigt Vorgaben (Für alle Ordner, Für diesen Ordner, Letzte Auswahl merken), Tastenkürzel, Installationen mit Verbindungen und Diagnose und Regeln für diesen Ordner, ohne `notice`; sie steht in der Gliederung zwischen Dokumente und Dieser Ordner (Unit-Test)
- [x] Speichern schreibt `ProviderPreferences` und `providerActions`; Abschalten einer Installation oder von `direct` fragt vorher, `confirm-disable` des Hauptprozesses führt zur Rückfrage, `stale` zeigt den neuen Text und „Neu laden“ lädt den Entwurf neu (Unit-Tests, aus `SessionPreferences.test.ts` übernommen)
- [x] `OverviewTop.vue`, `ProviderQuickStart.vue`, `SessionTargetChoice.vue` und die Schnellstart-Aktion `settings` öffnen die Seite mit Fokus auf `h2` „Anbieter“; aus „Neue Session“ schließt sich der Dialog vorher (Unit-Tests, `EnvironmentView.keys.test.ts` angepasst)
- [x] `SessionPreferences.vue` und das Zahnrad der Titelzeile sind entfernt, ohne toten Code und ohne ungenutztes Katalogwort (fallow); `TitleBar.test.ts`, `NewSessionDialog.native.test.ts` und `tests/web/native-overview.web.mjs`, `native-worktree.web.mjs` gehen über die Seite
- [x] Tastatur: Tab erreicht jedes Feld der Gruppe und Speichern; die Rückfrage ist mit Tastatur bestätig- und abbrechbar, der Fokus geht danach an einen sinnvollen Ort (Unit-Test der Rollen und Attribute)
- [x] Alle Texte aus dem Katalog de und en, vorhandene Wörter aus `provider-settings.ts` wiederverwendet; neu nur der Text für `stale` auf der Seite
- [x] E2E in `tests/e2e/fake/`: Seite über „Einstellungen“ im Ribbon öffnen, Vorgabe „Für alle Ordner“ ändern, speichern, „Neue Session“ zeigt die neue Vorgabe; der Knopf über dem Raster springt zur Gruppe Anbieter
- [x] `docs/` nennt weder Dialog „Anbieter“ noch Zahnrad der Titelzeile
- [x] `npm run check` und `npm run quality:change` grün

## Comments

- 2026-12-14: Die Vorgaben des Leiters zur Seite Einstellungen sind vom Produktverantwortlichen bestätigt, siehe Entscheidung 28 der Spezifikation.
- 2026-12-14: gebaut in Welle 5 auf `feature/app-rahmen-seitenleiste` (1057a8536, 415112496, 0b44bca2a), Prüfung am Ende. Nach dem Speichern bleibt die Seite und zeigt „Gespeichert“; E2E 22j nicht lokal gelaufen.
- 2026-12-14: Prüfung des Ganzen auf `feature/app-rahmen-seitenleiste` (nach Zusammenführen der Basis `feature/native-agent-sessions`): CI 49323744454/49323750121 grün (Typprüfung, ESLint, Unit-Tests, fallow mit Abdeckung, E2E fake/real/sprache auf Windows und macOS); `npm run quality:change -- --base origin/feature/native-agent-sessions` ohne neuen Fund. Drei Reviews (Spezifikation, Zusammenspiel, Standards), P0/P1 behoben. Von Hand prüfen: Bildschirm gegen Clickdummy Variante D, schmales Fenster, Tastaturwege.
