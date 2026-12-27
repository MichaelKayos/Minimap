---
stage: verify
---

# 14: Politur: Karte, Löschdialog und Rückfrage beim Beenden

**What to build:** Die drei Ansichten nebeneinander auf Wortwahl, Fokus und schmale Breiten durchsehen und angleichen.

**Type:** task

**Blocked by:** 11

**Status:** ready-for-agent

Anlass: [Retro zu PR #278](../../../docs/retros/pr-claude-sandbox-projekt-9ca4c4-ef5e7c0.md).

## Abnahmekriterien

- [x] Gleiche Handlungen und Zustände heißen in allen drei Ansichten gleich, deutsch und englisch
  - Prüfung: review · Texte nebeneinander · studio
  - Beleg: manuell · Tabelle „Texte nebeneinander“ unter Comments
- [x] Nach jedem Schließen und Löschen steht der Tastaturfokus an einer sinnvollen Stelle
  - Prüfung: standard · nur mit der Tastatur bedient · studio
  - Beleg: manuell · Tabelle „Fokus“ unter Comments, mit dem, was nur Komponententests belegen
- [x] Bilder bei 560, 700, 1030 und 1280 px liegen im Ticket
  - Prüfung: review · gegen Clickdummy und `DESIGN.md` · studio
  - Beleg: screenshot · zwölf Bilder unter Comments · a33917061

## Comments

**Umgesetzt.** Texte verglichen, Fokus nur mit der Tastatur geprüft, Bilder angesehen.

### Texte nebeneinander

„=“: schon vorher gleich.

| Handlung oder Zustand | Karte | Löschdialog | Beenden | Englisch | |
| --- | --- | --- | --- | --- | --- |
| löschen | Löschen; Sandbox löschen … | Löschen | Löschen | Delete; Delete sandbox … | = |
| löschen, wenn etwas läuft | | Stoppen und löschen | Stoppen und löschen | Stop and delete | = |
| behalten | Behalten … | | Behalten … | Keep … | = |
| abbrechen | | Abbrechen | Abbrechen | Cancel | = |
| Änderungen, Worktrees | 2 Änderungen · 1 Worktree | 2 Änderungen · 1 Worktree | 2 Änderungen · 1 Worktree | 2 changes · 1 worktree | geändert: Die Karte einer benutzten Sandbox zählte den Worktree mit („3 Änderungen“) |
| ohne Änderungen | Unverändert | Unverändert | Unverändert | Unchanged | = |
| unbekannt | Änderungen unbekannt | Änderungen unbekannt; Sessions unbekannt | Änderungen unbekannt | Changes unknown; Sessions unknown | = |
| läuft | 1 Session · läuft | 1 Session läuft; 1 Terminal läuft | 1 Session läuft; 1 Terminal läuft | 1 session running; 1 terminal running | = |
| Fremdes | Vielleicht in Benutzung | Hinweis: Es ist vielleicht noch in Benutzung | Vielleicht in Benutzung · Bleibt | May be in use · Stays | = |
| Ordner festgehalten | Programm hielt Ordner fest | Hinweis: Ein Programm hält den Ordner fest | | A program held the folder | geändert: Die Karte sagte „Ordner war gesperrt“ |
| Minimap arbeitet | Wird gelöscht …; Wird verschoben … | Wird geprüft … | Wird verschoben … | Deleting …; Moving …; Checking … | geändert: „Wird verschoben“ hatte kein „…“ |

Gelassen, weil im Clickdummy oder in der Spec entschieden: „Löschen“ der verwaisten ohne „…“, obwohl es fragt; „Stoppen“, obwohl das Glossar bei Sessions „Beenden“ sagt; „Beenden“ als Knopf, wenn nur Sandboxes fragen, sonst „Minimap beenden“.

### Fokus

| Danach | Fokus | |
| --- | --- | --- |
| Löschdialog abgebrochen oder wegen Fremdem geschlossen | der Knopf, der fragte (Papierkorb, „Löschen“, Umschalter) | = |
| gelöscht | die nächste Karte, ohne Karten „Sandbox-Projekt“ | = |
| Löschen gescheitert | dieselbe Karte, bei einer verwaisten „Behalten …“ | = |
| Hinweis geschlossen | Startseite: die Karte, an der er zuletzt war; Umschalter: sein Knopf | neu, vorher nirgends |
| Frage schließt sich, weil die Sandbox verschwand oder geöffnet wurde | die Karte an ihrer Stelle | neu, vorher nirgends |
| Rückfrage beim Beenden abgebrochen, Umzug zu Ende | wo er vorher war | neu, vorher nirgends |

In der laufenden Dev-App mit eigenem Profil und echten Tasten geprüft: Abbrechen an Karte und Umschalter, Löschen einer benutzten Sandbox, Rückfrage beim Beenden. Im Wegwerf-Clickdummy (Chromium): Fremdes, gescheitertes Löschen, Hinweis geschlossen, verwaiste. Nur durch Komponententests belegt: die Frage, die sich mit der Karte schließt, und der Hinweis am Umschalter. Der Dialog während des Umzugs ist nicht im Browser geprüft.

### Bilder

- Karte: [560](../bilder/14/karte-560.png) · [700](../bilder/14/karte-700.png) · [1030](../bilder/14/karte-1030.png) · [1280](../bilder/14/karte-1280.png)
- Löschdialog: [560](../bilder/14/loeschen-560.png) · [700](../bilder/14/loeschen-700.png) · [1030](../bilder/14/loeschen-1030.png) · [1280](../bilder/14/loeschen-1280.png)
- Beenden: [560](../bilder/14/beenden-560.png) · [700](../bilder/14/beenden-700.png) · [1030](../bilder/14/beenden-1030.png) · [1280](../bilder/14/beenden-1280.png)

Die Bilder stammen aus dem Wegwerf-Clickdummy mit den echten Komponenten und erfundenen Daten (gelöscht); benutzte Karte, Löschdialog und Rückfrage beim Beenden wurden vor der letzten Änderung am Stil auch in der Dev-App bei den vier Breiten auf Überlauf geprüft. Nichts läuft über, deutsch und englisch. Behoben: Umbrochene Zeilen der Angaben begannen mit „·“ und standen eingerückt; in der Rückfrage beim Beenden war der Abstand vor „1 Terminal läuft“ zu groß.
