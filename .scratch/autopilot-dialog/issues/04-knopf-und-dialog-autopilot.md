---
stage: verify
---

# 04: Knopf und Dialog „Autopilot“

**Früher:** `always-on-agents/08`

**What to build:** Der Knopf „Autopilot“ im Kopf von „Alle Sessions“ zeigt den Zustand als Wort und öffnet den Dialog, in dem der Autopilot eingestellt und ein- und ausgeschaltet wird.

**Type:** task

**Blocked by:** 01, always-on-agents/04, always-on-agents/05, 03

**Status:** ready-for-agent

Plan: [spec.md](../../always-on-agents/spec.md), Q19, Q20, Q31–Q37, Abschnitt „Dialog ‚Autopilot‘“ und das Ergebnis des Clickdummys (01).

## Abnahmekriterien

- [x] Knopf vor „Beendet (n)“ in `OverviewTop.vue`, Zustand als Wort: „Autopilot aus“, „Autopilot · n von k läuft · m in <Auslöserspalte>“, „Autopilot angehalten“; dieselbe Formel im Untertitel des Dialogs (Q20, Q32).
- [x] Dialog nach dem Clickdummy: Ein/Aus, Auslöserspalte, Features oder Epics, Gleichzeitigkeit, Vorlage je Einstieg, Modell, Effort, Berechtigungsmodus.
- [x] Einstellungen gelten erst mit „Übernehmen“, „Verwerfen“ nimmt sie zurück; höchstens ein Hauptknopf (Q31).
- [x] Reiter „Tickets“: Hängengeblieben zuerst, mit Ursache, Zeit, aufklappbarer Ausgabe und „Erneut starten“ („Startet …“); In Arbeit mit *braucht dich* zuerst; Als Nächstes; Blockiert zugeklappt; die letzten abgeschlossenen Läufe (Q33, Q36).
- [x] Farbe nur als Status: Fehler und „angehalten“ rot, *braucht dich* amber, *läuft* blau, „an“ ohne Farbe (Q34).
- [x] Alle Texte aus dem Katalog in Deutsch und Englisch, „Autopilot“ in beiden Sprachen (Q19); keine erklärenden Hinweissätze.
- [x] Mit der Tastatur bedienbar.
- [x] Unit-Tests (dom) für Zustandswort und Dialog; e2e für Einschalten und Ausschalten.

## Comments

**2026-12-11:** gebaut in Welle 4 auf `feature/always-on-agents` (Commits `9534cfcd`, `260576c8`, `e9ea2251`, `5234fd9d`), Prüfung am Ende.

**2026-12-11, Prüfung am Ende (implement-feature):** auf `feature/always-on-agents` `npm run check` grün (668 Dateien, 8079 Tests, Coverage, Build, Budget, quality); `npm run quality:change -- --base 3a6a769d` ohne neue Befunde; Fake-E2E 182 bestanden, die zwei roten Fälle (14 Anordnung, 15 Tastatur) zählten den neuen Knopf „Autopilot“ nicht mit, angepasst und einzeln grün. Reviews (Spec, Integration, Standards) ohne P0, alle P1 behoben; Verbesserungs- und Polierdurchgang gemacht. Von Hand prüfen: Autopilot in der echten App einschalten, ein Ticket aus Ready bis in die Prüfspalte laufen lassen, Vertrauensabfrage von Claude im neuen Worktree-Ordner beobachten.
