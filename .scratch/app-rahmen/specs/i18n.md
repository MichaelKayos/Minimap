---
title: "Mehrsprachigkeit: Deutsch und Englisch"
description: "Minimap spricht Deutsch und Englisch, folgt beim ersten Start der Systemsprache und lässt sich im Menü sofort umstellen."
---

# Mehrsprachigkeit: Deutsch und Englisch

Stand: 4. Dezember 2026. Tickets: [issues/](issues/).

## 1. Ziel

Minimap spricht Deutsch oder Englisch. Beim ersten Start folgt die App der Sprache des Systems (Deutsch, wenn das System Deutsch spricht, sonst Englisch). Im Menü lässt sich die Sprache festlegen; die Wahl gilt sofort in allen Fenstern, ohne Neustart, und bleibt über Neustarts erhalten.

**Nicht-Ziele**

- Keine dritte Sprache jetzt. Der Aufbau erlaubt sie später ohne Umbau (ein weiterer Katalog, ein Eintrag im Menü).
- Kommentare, Doku, README, ADRs, Tickets, Commit-Texte und Log-Meldungen bleiben deutsch.
- Keine Übersetzung von Inhalten aus Claude Code: Transkripte, Terminal, Namen von Sessions.
- Kein Rechts-nach-links.

**Darf nicht passieren**

- Text, den die App mit `claude` austauscht oder auf dessen Bildschirm sucht, ändert sich mit der Sprache (siehe Abschnitt 3, Art C).
- Ein Fenster zeigt nach dem Umschalten noch Text in der alten Sprache, außer Meldungen, die schon vorher angezeigt wurden (Abschnitt 4.4).
- Ein Test hängt von der Sprache des Rechners ab, auf dem er läuft.

## 2. Befund

Alle Texte stehen deutsch direkt im Code, rund 350 Stellen:

| Wo | Was | Dateien (Auswahl) |
|---|---|---|
| Oberfläche | Vorlagen, `title`, `aria-label`, `placeholder`, Texte in `<script>` | 33 Komponenten, am meisten `EnvironmentView`, `SessionSwitcher`, `FilePreview`, `FileExplorer`, `StartPage`, `NewSessionDialog`; dazu `status.ts`, `start-steps.ts`, `preview/frontmatter.ts` |
| Menüs | App-Menü, Kontextmenüs | `menu-template.ts`, `session-menu.ts`, `explorer/context-menu.ts` |
| Dialoge | `dialog.showMessageBox` | `menu.ts`, `quit.ts`, `stop-from-window.ts`, `open-environment.ts`, `message-box.ts` |
| Fehler | `Failure.message`, im Hauptprozess gebaut, in der Oberfläche nur gezeigt | `rename/rename.ts`, `new-session.ts`, `resume.ts`, `claude-check.ts`, `terminals.ts`, `platform/*` |
| Formate | feste `de`/`de-DE` | `format.ts` (`timeFormat`), `start-steps.ts` (`seconds`), `explorer/entries.ts` (`byName`), `FileSearch.vue` |
| Tests | prüfen deutsche Texte | `tests/e2e/minimap.e2e.mjs`, Unit-Tests von `menu-template`, `stop-question`, `new-session`, … |

## 3. Drei Arten von Text

| Art | Beispiel | Regel |
|---|---|---|
| **A: Oberfläche** | Menüs, Knöpfe, Dialoge, Fehlermeldungen, Status-Wörter | über den Katalog, in beiden Sprachen |
| **B: Diagnose** | Logs, Aufzeichnung, Meldungen von `Error` für das Log | bleibt deutsch, nie im Katalog |
| **C: Gespräch mit `claude`** | Argumente, Prompt-Texte, Muster auf dem Bildschirm (`rename/prompt-screen.ts`), Texte in `fake-claude-prompt.cjs` | nie übersetzen, nie aus dem Katalog |

Ticket 09 macht die Grenze prüfbar.

## 4. Ansatz

### 4.1 Katalog

Kein `vue-i18n`: Es deckt nur die Oberfläche ab, Menüs und Dialoge leben im Hauptprozess. Stattdessen ein kleiner eigener Katalog in `src/shared/i18n/` (darf laut `eslint.config.js` von Hauptprozess und Oberfläche genutzt werden):

- `de.ts` ist die Quelle: ein verschachteltes Objekt, Schlüssel nach Ort (`menu.file.quit`, `stopQuestion.title`, …).
- `en.ts` hat den Typ `Messages` von `de.ts`. Fehlt ein Schlüssel oder passt ein Parameter nicht, scheitert `npm run typecheck`.
- Ein Eintrag ist ein Text oder eine Funktion mit Parametern: `stopQuestion: ({ title }) => \`„${title}" beenden?\``. Damit sind Anführungszeichen je Sprache (`„…"` / `"…"`) und Mehrzahl (`Intl.PluralRules` oder einfach `n === 1 ? … : …`) Sache des Katalogs, nicht des Aufrufers.
- `t(language)` liefert den Katalog einer Sprache. Keine Schlüssel als Zeichenketten, sondern Zugriff über das Objekt (`m.menu.file.quit`), damit Tippfehler der Typprüfung auffallen.
- Wahl und Begründung als ADR 0005.

### 4.2 Sprache bestimmen und merken

- `Language = 'de' | 'en'`, `LanguageSetting = Language | 'system'`.
- Systemsprache: `app.getPreferredSystemLanguages()[0]` beginnt mit `de` → `de`, sonst `en`.
- Die Wahl steht in `userData/settings.json` (`{ "language": "system" | "de" | "en" }`), gelesen und geschrieben wie `environments.json` über `json-file.ts`. Unlesbar oder unbekannt heißt `system`.
- Zum Festnageln (Tests, Screenshots): Umgebungsvariable `MINIMAP_LANGUAGE=de|en` gewinnt vor allem anderen.

### 4.3 Umschalten ohne Neustart

- Menü „Darstellung → Sprache“ (/ „View → Language“) mit drei Radio-Einträgen: „Wie das System“, „Deutsch“, „English“. Die Namen der Sprachen stehen in ihrer eigenen Sprache.
- Hauptprozess: ein Modul `language.ts` hält die aktuelle Sprache, meldet Änderungen. Bei einer Änderung baut er das App-Menü neu und schickt das Ereignis `app.language-changed` an alle Fenster.
- Vertrag: `app.language` (Anfrage) und `app.languageChanged` (Ereignis), in `shared/contract/app.ts`.
- Erstes Bild: Das Preload-Skript kennt die Sprache schon beim Laden, über `webPreferences.additionalArguments` (`--minimap-language=en`), und legt sie wie `host` auf `window.minimap`. Kein Aufblitzen der falschen Sprache.
- Oberfläche: ein reaktiver Wert (`useMessages()` liefert `computed` des Katalogs), Komponenten schreiben `{{ m.sessionHeader.stop }}`. `<html lang>` folgt der Sprache.
- Beim Neubau des App-Menüs bleibt der Zustand erhalten, der heute über `id` gesetzt wird (etwa `diagnostics-stop` während einer Aufzeichnung).
- Kontextmenüs und Dialoge werden ohnehin bei jedem Öffnen gebaut; sie lesen die Sprache zu dem Zeitpunkt.

### 4.4 Fehlermeldungen

`Failure.message` wird im Hauptprozess gebaut. Entscheidung: **Der Hauptprozess übersetzt beim Entstehen** in die aktuelle Sprache. Eine schon gezeigte Meldung bleibt nach dem Umschalten in der alten Sprache stehen, bis sie verschwindet. Das ist selten und harmlos; Schlüssel mit Parametern über IPC zu schicken, würde den Vertrag und jede Fehlerstelle ändern, ohne dass man es merkt.

Meldungen von `claude` selbst (stderr, `cli-failed`) bleiben, wie sie sind.

### 4.5 Formate

Feste Formatierer auf Modulebene (`timeFormat`, `seconds`, `byName`) werden zu Funktionen der Sprache (zwischengespeichert je Sprache). Zeit und Zahlen folgen der Sprache der App, nicht der des Systems. Die Sortierung von Dateinamen bleibt beim Collator `de` mit `numeric`: Für Dateinamen ist sie in beiden Sprachen gleich gut, und ein Wechsel würde die Reihenfolge im Explorer beim Umschalten springen lassen.

## 5. Begriffe auf Englisch

`GLOSSARY.md` legt die deutschen Wörter fest. Die englischen kommen als Zeile `_English_:` je Begriff dazu (Ticket 01):

| Deutsch | Englisch | Bewusst nicht |
|---|---|---|
| Umgebung | Environment | Workspace, Project |
| Session | Session | Chat, Conversation |
| Subagent | Subagent | Agent |
| Fremde Session | Outside session | External session |
| Status *braucht dich* / *frei* / *läuft* / *beendet* | *needs you* / *ready* / *running* / *ended* | idle, busy, waiting |
| Subagent-Status *läuft* / *fertig* / *unbekannt* | *running* / *done* / *unknown* | |

Die übrigen Begriffe im Glossar bekommen ihre englische Form beim Ticket, das sie zuerst übersetzt.

## 6. Tests

- `MINIMAP_LANGUAGE=de` in `tests/e2e/run.mjs` und im Screenshot-Lauf: Die vorhandenen Tests bleiben deutsch und laufen auf jedem Rechner gleich.
- Unit-Tests, die Text prüfen, bekommen die Sprache als Parameter (`menuTemplate(host, shortcut, actions, messages)`), nicht aus der Umgebung.
- Ein e2e-Test schaltet auf Englisch um und prüft Menü, Startseite und ein offenes Fenster ohne Neustart.
- Ticket 09: Ein Lint-Test findet deutschen Text außerhalb des Katalogs in Vorlagen und an Aufrufen von `showMessageBox`, `label:` und `title`.

## 7. Reihenfolge

| Ticket | Was | Hängt an |
|---|---|---|
| 01 | Leuchtspur: Katalog, Sprache bestimmen und merken, Menü „Sprache“, Umschalten live, Startseite übersetzt, ADR, Glossar | – |
| 02 | Menüs: App-Menü und Kontextmenüs | 01 |
| 03 | Dialoge im Hauptprozess | 01 |
| 04 | Fehlermeldungen (`Failure.message`) | 01 |
| 05 | Oberfläche I: Umgebung, Kopf, Kacheln, Umschalter, Status | 01 |
| 06 | Oberfläche II: Explorer, Suche, Vorschau, Lesen | 01 |
| 07 | Oberfläche III: Neue Session, Umbenennen, Beenden, Hinweise, Listen | 01 |
| 08 | Formate: Zeit, Zahlen | 01 |
| 09 | Wächter gegen festen Text, e2e auf Englisch, Abnahme | 02–08 |

02 bis 08 sind voneinander unabhängig.
