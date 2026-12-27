# Autopilot ausprobieren

[Clickdummy öffnen](clickdummy.html). Eine Datei, läuft direkt im Desktop-Browser. Farben, Rahmen, Seitenleiste, Baum, Kacheln, Felder und Dialograhmen sind aus dem Clickdummy der Worktrees kopiert (`.scratch/worktree-management/prototype/worktrees/`, dort mit Quellen je Block). Die Reiter des Dialogs stammen aus `WorkflowConfigDialog.vue`, die Kopfzeile von „Sessions“ aus `OverviewTop.vue`. Grundlage sind die Entscheidungen Q1–Q30 in [`../../spec.md`](../../../always-on-agents/spec.md) und Ticket 01.

Features, Spalten und Ticket-Titel stammen aus diesem Repo (Stand 10. Dezember 2026). Welche Tickets bereit sind, Sessions, Worktrees, Läufe und die Ausgabe von `npm ci` sind erfunden. Nichts wird gespeichert.

## Zum Durchklicken

1. **Knopf** im Kopf von „Sessions“ vor „Beendet (n)“. Er hat drei Zustände:
   - „Autopilot aus“
   - „Autopilot · 1 von 1 läuft · 7 in Ready“; läuft nichts, entfällt „n von m läuft“ („Autopilot · 7 in Ready“, im Untertitel des Dialogs ebenso), mit einem blauen Punkt nur, wenn etwas läuft
   - „Autopilot angehalten“, rot, weil es ein Fehlerzustand ist

   Farbe steht nur dort, wo sie Status ist; „an“ selbst ist nicht eingefärbt. Ein Klick öffnet den Dialog, Knopf und Untertitel nutzen dieselbe Formel.
2. **Dialog, Reiter „Tickets“** (öffnet zuerst; was dich braucht, steht oben):
   - **Hängengeblieben:** zweizeilig. Darunter steht die Ursache als Wort, etwa „Vorbereitung gescheitert“ in Rot, mit Zeit und Worktree. „Ausgabe“ klappt die Ausgabe des gescheiterten Schritts auf. „Erneut starten“ zeigt „Startet …“; danach wandert das Ticket nach „In Arbeit“ oder bekommt eine neue Zeit.
   - **In Arbeit:** *braucht dich* zuerst, dann *läuft*; Zeiten stehen hier nicht; nur ein Ticket, das vor weniger als 60 s abgeholt wurde, trägt „gerade“ (Q45, Q66).
   - **Als Nächstes aus Ready:** in der Reihenfolge des Wächters (Q9). Die Liste scrollt ab sechs Zeilen.
   - **Blockiert:** zugeklappt.
   - **Letzte Läufe:** nur abgeschlossene Läufe, die oben nicht schon stehen.
3. **Dialog, Reiter „Einstellungen“:**
   - **Aus Spalte:** nur Spalten links der Zielspalte, ohne Triage; in diesem Repo „Ready“ (Q35).
   - **Gleichzeitig:** 1–4.
   - **Features:** „Alle“ oder „Ausgewählte“, mit Suche. Ein Epic lässt sich als Ganzes wählen; wählt man darin ein Feature ab, wird das Epic zur Auswahl seiner übrigen Features. Daneben steht „n ausgewählt · m in Ready“.
   - **Vorlagen:** für Aufgabe und Bug, gruppiert nach Quelle (Repo, Vorgabe).
   - **Modell, Aufwand, Berechtigungsmodus:** ohne „Alles erlauben“.

   Änderungen gelten erst mit **„Übernehmen“**; „Verwerfen“ nimmt sie zurück. Das ist dieselbe Disziplin wie in „Workflow konfigurieren“.
4. **Fuß:**
   - Links „Einschalten“ bzw. „Ausschalten“, bei „angehalten“ zusätzlich „Fortsetzen“.
   - Rechts „Schließen“, bei geänderten Einstellungen „Verwerfen“ und „Übernehmen“.
   - Es gibt höchstens einen Hauptknopf.
5. **Abholen:** Ist der Autopilot an und ein Platz frei (nur *läuft* belegt einen, Q8), holt der Wächter nach knapp einer Sekunde das nächste Ticket. Ins Protokoll kommen:
   - `git worktree add`
   - die Vorbereitung
   - `stage` und `sessions:` in der Kopie im Worktree (Q12)
   - `claude --bg`

   Die neue Kachel wird hinten angefügt, damit das Raster nicht unter dem Zeiger springt.
6. **Kennzeichnung:** Sessions heißen wie jeder Ticket-Start „#07 Titel“ (`sessionName`). Automatische tragen „CLI · Hintergrund · automatisch“ auf der Kachel und „automatisch“ im Session-Baum (Q17).
7. **Prototyp-Leiste:**
   - Die laufende automatische Session wird „fertig → Verify“, „Check rot“ oder „braucht dich“; „Antwort gegeben“ setzt sie fort.
   - „Nächster Start scheitert“ lässt einen Start scheitern; nach drei hintereinander hält der Autopilot an (Q14).
   - „Viele“ zeigt 40 Tickets in Ready und 4 gleichzeitige Sessions.

## Direkt in einen Zustand

- `#`: an, 1 läuft, 1 braucht dich, 1 hängengeblieben
- `#off`: Autopilot aus
- `#paused`: angehalten nach 3 gescheiterten Starts
- `#dialog=tickets` / `#dialog=settings`: Dialog mit dem jeweiligen Reiter
- `&output`: Ausgabe von `app-rahmen #32` aufgeklappt; `&blocked`: „Blockiert“ aufgeklappt
- `#dialog=settings&scope=picked`: Einstellungen mit „Ausgewählte“ (Epic Agentic Development und Codebase & Quality)
- `#stress`: 40 Tickets in Ready, 4 gleichzeitig, sehr lange Titel
- `#fail`: der nächste Start scheitert
- `&panel`: öffnet die Prototyp-Leiste

Teile lassen sich verbinden, etwa `#paused&dialog=tickets&output&panel`.

## Aus der Review (Runde 2), vom Nutzer entschieden (Spec Q31–Q37)

- **Einstellungen erst mit „Übernehmen“** (Q31). Bisher galten sie sofort; dann startete ein Pfeiltastendruck auf „Gleichzeitig“ sofort weitere Sessions.
- **„n in Ready“ statt „n bereit“** (Q32) auf Knopf und Untertitel (ändert den Wortlaut aus Q20). „bereit“ hieße im Englischen „ready“ und kollidiert dort mit dem Status *ready* (frei).
- **Hängengeblieben mit Ursache und Ausgabe** (Q33). Die Ursache steht als Wort, die Ausgabe ist aufklappbar. Das Ergebnis „Vorbereitung gescheitert“ bzw. „Start gescheitert“ kommt zu den Wörtern aus Q21.
- **„Erneut starten“** startet sofort, auch bei „aus“, „angehalten“ oder vollen Plätzen, zählt nicht zu den 3 Fehlstarts und hebt „angehalten“ nicht auf (Q36).
- **Fehlerfarbe Rot statt Amber** (Q34) für „angehalten“, „Vorbereitung gescheitert“ und „Check rot“; Amber bleibt *braucht dich*.

- **Auslöserspalte nie die Zielspalte** (Q35): In diesem Repo bleibt nur „Ready“.
- **Aufgeben** eines hängengebliebenen Tickets im Reiter „Worktrees“, kein Knopf im Dialog (Q37).

## Nur angedeutet

Explorer, Reiter „Worktrees“, Board, das Öffnen einer Session und das Terminal.
