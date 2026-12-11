# Agent Inbox ausprobieren

[Clickdummy öffnen](clickdummy.html). Eine Datei, die direkt im Desktop-Browser läuft. Rahmen, Tokens, Knöpfe, Seitenleiste, Kacheln, Dialograhmen, Kontextmenü und die Prototyp-Leiste sind unverändert aus dem Clickdummy des Autopilots kopiert (`.scratch/always-on-agents/prototype/autopilot/`, dort mit der Quelle je Block). Neu ist nur der Teil unter „Neu für die Agent Inbox“. Grundlage sind die Entscheidungen Q1–Q30 in [`../../spec.md`](../../spec.md).

Bereiche und Ticket-Titel stammen aus diesem Repo (Stand 11. Dezember 2026). Agenten, Chats, Zustellungen, Antworten und Session-IDs sind erfunden. Antworten kommen nach etwa 3 s. Nichts wird gespeichert; „Prototyp“ oben rechts zeigt, was der Hauptprozess schreiben oder starten würde.

## Zum Durchklicken

1. **Seitenleiste** (Q29): Unter „Alle Sessions“ und „Features“ steht die Zeile „Inbox“.
   - Sind Fragen offen, zeigt sie „n brauchen dich“ in Amber, sonst wie die anderen Zeilen die Zahl offener Chats.
   - Der Zähler über dem Session-Raster zählt weiter nur Sessions (Q30).
   - Die Titelzeile zählt beides zusammen (Q17).
2. **Liste** mit den Filtern „Braucht dich“, „Ungelesen“, „Alle“ und „Archiv“ und einer Suche nach Titel, Teilnehmer und Ticket.
   - Jede Zeile hat Titel, Zeit, letzten Absender mit Ausschnitt und genau ein Zustandswort.
   - Dazu kommen „n neu“ und das erste Ticket.
3. **Verlauf:** Zeilen statt Blasen. Jede Zeile hat Name, Rolle, Art, Empfänger und Zeit.
   - Unter Nachrichten an Agenten steht je Empfänger die Zustellung als Wort (Q13); ein Klick öffnet die Zustelldetails.
   - Eine laufende Antwort steht als *in Arbeit* mit wachsendem Text darunter.
4. **Frage an dich** (Review, Orchestrator): Rahmen wie eine Kachel, die dich braucht. Sie zeigt Grund, „Wenn es wartet“, Ticket, Optionen und eine Anmerkung.
   - „Antworten“ bzw. „Entscheiden“ ist erst mit einer Wahl aktiv.
   - „Weitergeben …“ wählt einen Agenten.
   - „Erledigen …“ verlangt einen Grund.
   - Öffnen allein ändert nichts. Vertagen fehlt, Snooze ist P1 (Q26).
5. **Orchestrator (Journey G, Q16):** Die Antwort setzt die Session per `claude --bg --resume` fort; das steht im Protokoll.
   - Im Session-Baum wird #04 von *beendet* zu *läuft*.
   - Im Dialog „Autopilot“ (Sessions → Knopf „Autopilot“) steht #04 vorher als *braucht dich* mit „Zur Frage“.
6. **Composer:** Empfänger als Chips, „+ Empfänger“ mit „Alle Agenten · Runde“, Art, „Antwort erwartet“, „Referenz“ und rechts die Zahl der Agenten, die aktiviert werden.
   - „Senden“ oder Strg+Enter.
   - Ohne „Antwort erwartet“ aktiviert eine Nachricht keinen Agenten.
   - Der Entwurf bleibt je Chat erhalten.
   - „Referenz“ öffnet eine Auswahl mit Suche und Mehrfachwahl: Epics, dann je Feature die Zeile des Features und darunter seine Tickets (Pfeiltasten, Enter, Esc).
   - Im Dialog „Neuer Chat“ ist dieselbe Auswahl ein zugeklapptes Feld „Referenzen“ unter der Nachricht; die gewählten stehen als Chips darunter.
7. **Runde:** Im Chat „Runde: Fehlermeldungen prüfen“ antworten Architekt und Prüfer.
   - Der Tester startet *manuell* und steht als *wartet auf Freigabe*; die Zustelldetails bieten „Ausführen“.
   - Eine neue Runde lässt sich im Composer anstoßen.
8. **Grenze:** Im Chat „Worktree vorbereiten“ ist die Kette nach 8 Aktivierungen *angehalten*.
   - Eine neue Nachricht von dir beginnt sie neu (Q19); die alte Zustellung wird *abgebrochen*.
9. **Details** (Knopf im Kopf des Chats, × schließt): Teilnehmer mit Aktivierung, Modus, verknüpfte Tickets, offene Fragen und Zustellungen, Grenzen der Kette und der Ordner unter `.minimap/chats/`.
10. **⋯ am Chat:** „Umbenennen …“, „Anhalten“/„Fortsetzen“, „Ordner zeigen“ und „Archivieren …“.
    - Archivieren fragt nach offenen Fragen und Zustellungen.
    - Ein archivierter Chat hat „Wieder öffnen“ und „Löschen …“.
11. **Zustelldetails** (UI09): je Empfänger Zustand, Versuch, Zeit und Grund. Je nach Zustand gibt es „Ausführen“, „Erneut ausführen“, „Stoppen“ oder „Abbrechen“.
    - „Verlauf ansehen“ zeigt das Transkript der Inbox-Session lesend (Q14).
12. **Agenten** (UI06/UI07): Liste mit Aktivierung und Rechten. „Bearbeiten“ öffnet das Profil mit Name, ID, Rollenprompt, Modell, Aufwand, Vorlage, Aktivierung, Rechten und „Darf schreiben an“; „Speichern“ schreibt `.minimap/agents/<id>.md`.
13. **Einstellungen** (UI10): „Alle Inbox-Turns anhalten“, die fünf Grenzen und den Provider. Änderungen gelten erst mit „Übernehmen“.

## Prototyp-Leiste

- **Nächster Turn scheitert:** der nächste Turn endet *gescheitert* (Rate limit). Er zählt in „Braucht dich“, „Erneut ausführen“ ist dieselbe Zustellung mit einem neuen Versuch.
- **Claude Code abgemeldet:** neue Zustellungen werden *angehalten*; wieder angemeldet laufen sie weiter.
- **Fehlerfälle:** ein Chat mit ungültiger `thread.md`, eine Nachricht von einem unbekannten Absender (*abgebrochen*), eine ungültige Nachrichtendatei und ein ungültiges Profil.
- **Viele:** 60 Chats, 12 Agenten, lange Titel.
- **App neu gestartet:** *in Arbeit* wird *unklar*, *wartet* läuft weiter, nichts wird wiederholt (Q22).
- **Agent schreibt Datei:** Der Umsetzer legt von außen einen Chat an, der Zusteller stellt ihn ohne Freigabe zu (Q3).
- **Branch gewechselt:** Ein Chat kommt mit dem Checkout und wird Historie ohne Zustellung (Q10).

## Direkt in einen Zustand

- `#chat=<id>`: `review`, `waechter`, `konzept`, `runde`, `uebergabe`, `kette`, `frage`, `archiv` (mit `#errors` auch `kaputt`)
- `#filter=needs|unread|all|archive`
- `#list`: die Liste statt des Verlaufs (schmal)
- `&details`: Details des Chats
- `#dialog=new|agents|settings|autopilot`, `#dialog=agent:reviewer`, `#dialog=delivery:u1` (mit `#chat=runde`), `#dialog=transcript`, `#dialog=forward:r3`, `#dialog=dismiss:r3`
- `#view=sessions`: Sessions mit dem Knopf „Autopilot“; `#view=sessions&dialog=autopilot`
- `#empty`: leere Inbox (UI01)
- `#stress`, `#errors`, `#paused`, `#offline`
- `&panel`: Prototyp-Leiste
- `&round`: Entwurf einer neuen Runde im Chat `runde`

Teile lassen sich verbinden, etwa `#stress&errors&chat=kaputt&filter=needs&panel`.

## Geprüft

In der Browser-Ansicht von Claude geklickt:
- die Antwort an den Orchestrator mit dem Wechsel im Session-Baum und dem Zähler
- eine Nachricht in einer angehaltenen Kette, mit Antwort

Nur auf Screenshots angesehen:
- bei 1280, 1030 und 700 px: Review, Orchestrator, Runde mit Details, Grenze, Zustelldetails, Autopilot, Neuer Chat, Agentenprofil, Agentenliste (viele) und Einstellungen (abgemeldet)
- leer, sowie Fehlerfälle mit vielen Chats im Filter „Braucht dich“

`impeccable shot` fand kein Chrome. `impeccable detect` meldet nur Werte im kopierten Teil, die schon im Clickdummy des Autopilots stehen.

## Nur angedeutet

Explorer, Board, Features, das Öffnen eines Tickets oder einer Datei (nur ein Eintrag im Protokoll), der Reiter „Einstellungen“ im Dialog „Autopilot“ und Tastaturkürzel außer Strg+Enter.
