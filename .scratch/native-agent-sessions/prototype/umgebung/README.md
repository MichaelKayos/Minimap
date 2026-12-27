# Umgebung in der Begleitfläche

Der Reiter **Umgebung** neben Vorschau, Änderungen und Team einer Agenten-Session, nach der Seitenleiste der Claude-Desktop-App. Ticket [57](../../issues/57-umgebung-im-begleitbereich.md), Entscheidung 6 der [Spec](../../spec.md).

Start: `npm run clickdummy -- native-agent-sessions/umgebung`, statisch `npm run clickdummy:build -- native-agent-sessions/umgebung` (`dist/clickdummy.html`).

## Zustände und Hash-Links

| Hash | Was |
|---|---|
| `#offen` | Session im Hauptordner, vier Worktrees, sechs Aufgaben, sechs Dateien |
| `#worktree` | Session im Worktree `kontakte-04`, Hauptordner in der Liste |
| `#ohne-aufgaben` | keine Abschnitte Hintergrundaufgaben und Dateien |
| `#chat` | Begleitfläche eingeklappt |
| `&last` | zwölf Worktrees, vierzehn Aufgaben, 23 Dateien |
| `&lange-namen` | lange Ordner-, Branch- und Repository-Namen |
| `&ohne-git` | Ordner ohne Git und ohne Anweisungen (**Hinzufügen**) |

## Durchklicken

Zeilen öffnen Ordner, Branch, Repository, Anweisungen oder Gedächtnis; der Klick steht im Protokoll des Panels „Prototyp“. ■ stoppt eine Aufgabe, sie rutscht mit „Gestoppt“ nach unten. „n weitere anzeigen“ klappt die Liste auf. Eine Datei öffnet sich per Klick (Protokoll), **Änderungen prüfen** wechselt zum Reiter Änderungen.

## Echt und erfunden

- Entwurf: `NativeEnvironment.vue` (zieht nach `src/renderer/src/components/sessions/`), Texte in `texte.ts` (ziehen als `nativeEnvironment` in den Katalog).
- Rahmen `Werkplatz.vue`: Chatspur vereinfacht, Reiterleiste nach `NativeWorkspace.vue` nachgebaut (CSS übernommen), Vorschau, Änderungen und Team ohne Inhalt. Texte der Leiste aus dem Katalog.
- Daten in `model.ts`, erfunden; in der App kämen sie aus Environment-, Git-Branch- und Worktree-Store und aus dem Snapshot der Session (Datenquelle der Aufgaben offen, siehe Ticket).
