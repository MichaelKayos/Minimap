# ITER-02 · Direkt vom Projekt zur neuen Session

Stand 18. Dezember 2026 · Empfehlung für den Clickdummy · Zuversicht mittel für die Machbarkeit, offen für den Zeitgewinn

**Im Ordnerfenster zuerst den Auftrag schreiben.** Das Eingabefeld horizontal zentrieren und so hoch platzieren, dass die erste wartende Session und die Zahl der Prüfungen im selben Blickfeld bleiben. Die [Entscheidungen aus Runde 1](../../../../spec.md#entscheidungen) trennen dieses Fenster von der [Startseite mit mehreren Ordnern](https://github.com/MichaelKayos/Minimap/blob/e51445ced61267a6b2b07b9d5afa9dafcbffcf9b/src/renderer/src/components/start/StartPage.vue). Dort müsste vor dem Senden erst das Zielprojekt eindeutig feststehen.

## Was andere Werkzeuge zeigen

- [Claude Code Desktop](https://code.claude.com/docs/en/desktop#start-a-session) dokumentiert unter anderem eine mittig platzierte Eingabe. Direkt darunter stehen Projektordner und Ausführungsort. Bei einem lokalen Git-Repository bietet das Menü Branch und Worktree an. Für Minimap folgt daraus ein sichtbarer Zielordner am Eingabefeld, auch wenn die Voreinstellung passt.
- [VS Code Agents](https://code.visualstudio.com/docs/agents/run/agents-window) erlaubt den Start aus einem bestimmten Workspace heraus, hält ungesendete Aufträge als Entwürfe vor und bietet die Sessionliste zum Wechseln an. Für Minimap lohnt sich ein Unterbrechungstest, bei dem eine Rückfrage mitten im Schreiben eintrifft.

Beide Quellen beschreiben Bedienwege. Ob die Platzierung in Minimap den Start beschleunigt, muss der Vergleich mit dem heutigen Ablauf zeigen.

## Konsequenzen für Minimap

1. **Startziel vor dem Senden zeigen.** Anbieter, Sessionart und Hauptordner oder Worktree neben „Session starten“ nennen. [Schnellstart](https://github.com/MichaelKayos/Minimap/blob/e51445ced61267a6b2b07b9d5afa9dafcbffcf9b/src/renderer/src/composables/use-quick-start-here.ts) berücksichtigt Ansicht und Projektvorgabe. Die [Anbieterauswahl](https://github.com/MichaelKayos/Minimap/blob/e51445ced61267a6b2b07b9d5afa9dafcbffcf9b/src/renderer/src/components/sessions/ProviderQuickStart.vue) startet direkt mit leerem Prompt oder öffnet etwa für native Sessions den Dialog. Ein getippter Auftrag muss in beiden Wegen erhalten bleiben. Bei fehlender Freigabe den [Startdialog mit seinen Prüfungen](https://github.com/MichaelKayos/Minimap/blob/e51445ced61267a6b2b07b9d5afa9dafcbffcf9b/src/renderer/src/composables/use-new-session-start.ts) vorbefüllen.
2. **Neue Session eindeutig kennzeichnen.** Im [Startdialog](https://github.com/MichaelKayos/Minimap/blob/e51445ced61267a6b2b07b9d5afa9dafcbffcf9b/src/renderer/src/sessions/new-session-form.ts) startet Strg beziehungsweise Cmd + Enter, im [nativen Chat](https://github.com/MichaelKayos/Minimap/blob/e51445ced61267a6b2b07b9d5afa9dafcbffcf9b/src/renderer/src/sessions/native-composer.ts) sendet Enter. Für den ersten Versuch das Startkürzel am Knopf zeigen und Enter für Zeilenumbrüche lassen. Unbeabsichtigte Starts und erfolglose Sendeversuche getrennt zählen.
3. **Vom Status direkt zum Anlass springen.** Unter der Eingabe „Braucht dich“ mit Sessiontitel und direktem Sprung zur Rückfrage zeigen. „Zur Prüfung“ separat mit Ticket und Sprung ins Board führen. Danach folgen laufende Sessions und Änderungen mit sichtbarem Vergleichszeitpunkt gemäß [PR 60](https://github.com/MichaelKayos/Minimap/pull/60). „Alle Sessions“ führt zum Raster.

## Abgleich mit offenen Entwürfen

| Quelle | Folgerung für diese Runde |
| --- | --- |
| [PR 107 · Projektstart](https://github.com/MichaelKayos/Minimap/pull/107) sieht Laden im Hintergrund vor. | Eingabe früh erlauben, bis zur Zielprüfung „Wird geladen“ anzeigen. Fehlende Zahlen offenlassen. |
| [PR 100 · Arbeitsstände](https://github.com/MichaelKayos/Minimap/pull/100) beschreibt einen Clickdummy für Sessions, Worktrees und Reviews. | Den Worktree am Start zeigen. Einen späteren Sprung zum Arbeitsstand erst bei vorhandenem Ziel anbieten. |
| [PR 68 · Prüfen und Abnehmen](https://github.com/MichaelKayos/Minimap/pull/68) schlägt eine Prüfliste im Feature Backlog vor. | Heute das Ticket öffnen. Eine spätere Prüfliste kann das Ziel für „Alle zur Prüfung“ werden. |

## Drei Tests mit fünf Personen

Vorschlag für den Vergleich mit dem heutigen Startdialog und dem [ersten Clickdummy](../../../../prototype/dashboard/README.md). Reihenfolge abwechseln, gleich lange Aufträge vorgeben und ab sichtbarem Projektfenster messen. Die Schwellen sind Vorschläge, es liegen keine Messwerte vor.

| Aufgabe | Erfolgskriterium |
| --- | --- |
| Einen vorgegebenen Auftrag im voreingestellten Projekt starten, dann einen zweiten in einem anderen Worktree. | Mindestens vier Personen starten den ersten Auftrag schneller als im Dialog. Kein Fehlstart im falschen Ordner und kein Doppelstart. |
| Nach einer Pause eine Rückfrage öffnen, ein Prüfticket finden und eine Änderung seit dem letzten Besuch nennen. | Mindestens vier Personen lösen alle drei Aufgaben in 60 Sekunden. Der erste Sprung zur Rückfrage braucht höchstens so viele Klicks wie in Runde 1. |
| Einen mehrzeiligen Auftrag beginnen, zur wartenden Session wechseln und zurückkehren. | Alle fünf finden Text und Ziel unverändert wieder. Beim Wechsel startet keine Session. |
