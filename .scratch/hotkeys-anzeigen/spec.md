---
title: "Hotkeys anzeigen"
description: "Ich möchte wenn der Nutzer in der Anwendung die Taste \"?\" drückt eine Übersicht aller existierender Hotkeys aus der Anwendung zu sehen bekommt"
epic: "early-access-release"
---

# Hotkeys anzeigen

## Ziel

Nachschlagen steht im Vordergrund: Wer `?` drückt, kennt die App meist schon und will schnell wissen, wie das Kürzel für eine bestimmte Aktion war. Entdecken (neue Nutzer merken, dass es Kürzel gibt) ist ein willkommener Nebeneffekt, aber kein eigenes Ziel. Daraus folgt: Die Übersicht braucht einen Filter und eine Gliederung nach Bereichen, aber keine Einführung und keine Tour.

## Öffnen

- `?` öffnet die Übersicht, wenn der Fokus **nicht** in einem Textfeld, einem Editor oder einem Terminal liegt. Dort bleibt `?` ein Zeichen; im Terminal geht es wie jede andere Taste an `claude` (Zurückhaltung gegenüber Claude Code).
- Ein Kürzel geht überall, auch aus dem Terminal: **Cmd+/** unter macOS, **F1** unter Windows und Linux (Entscheidung vom 14. Dezember 2026). Ctrl+/ ist verworfen: Terminals senden dafür meist dasselbe Zeichen wie Ctrl+_, und das ist in Claude Code „Rückgängig“ (Doku code.claude.com/docs/en/keybindings); dazu liegt `/` auf deutscher Tastatur auf Umschalt+7. F1 ist unter Windows die übliche Hilfe-Taste und in Claude Code frei. In einer reinen Shell (ohne Claude) bleibt F1 bei der Shell (etwa Hilfe in PowerShell); dort öffnen Menü und `?` die Übersicht.
- Menüeintrag **Hilfe → Tastenkürzel** mit diesem Kürzel.

## Inhalt und Anordnung

- Die Übersicht zeigt alle drei Arten von Kürzeln: Befehle mit Modifier aus dem Befehls-Register, Kürzel, die nur an einem Ort gelten (`/` im Board, Pfeiltasten im Raster, Esc in der Leseansicht …), und die Terminal-Tasten unter Windows und Linux (`docs/user-flows.md`, Abschnitt 22; Linux ergänzt im Review, weil dort dieselben Tasten gelten).
- Gegliedert nach Bereichen: Allgemein, Suche, Gehe zu, Felder, Raster, Explorer und Session-Baum, Board, Ansicht, Terminal.
- Nur die Kürzel des eigenen Systems: Cmd unter macOS, Ctrl unter Windows und Linux; Kürzel nur für ein System (Cmd+Q, Terminal-Tasten unter Windows und Linux) nur dort. Keine zweite Spalte für das andere System.
- Keine Hervorhebung „gilt gerade hier“ nach Fokus.
- Ein Filter oben mit Fokus beim Öffnen. Er findet nach Aktion, Bereich und Taste („shift+r“).
- **Eine Spalte**, ein Dialog im Rahmen der Suche (`SearchDialog.vue`), etwa 600 px breit; die Liste scrollt.
- **Ort als zweite Angabe:** Gilt ein Kürzel nur an einem Ort, den die Überschrift nicht schon nennt, steht der Ort grau hinter der Aktion („Zurück ins Raster · Leseansicht, Vorschau“, „Sessions suchen · Session-Baum“).
- Tasten als Kappen (`.key-hint`), beschriftet wie Menü und Tooltips (`keyLabel()` in `src/shared/command-keys.ts`: „Cmd+Shift+R“).
- Clickdummy: [prototype/uebersicht/](prototype/uebersicht/README.md).

## Quelle der Kürzel

- Befehle mit Modifier kommen direkt aus dem Befehls-Register (`src/shared/commands.ts`, `app-menu-commands.ts`, `pane-menu-commands.ts`): Titel, Tasten je System, Sichtbarkeit. Ein neuer Befehl mit Taste erscheint ohne weiteres Zutun in der Übersicht.
- Ortsgebundene Kürzel und die Terminal-Tasten unter Windows und Linux stehen in einem eigenen Katalog neben dem Register (Vorschlag `src/shared/key-catalog.ts`), mit Bereich, Tasten je System, optionalem Ort und Texten aus `src/shared/i18n/de/` und `en/`. Ihre Handler bleiben, wo sie sind.
- Ein Unit-Test prüft, dass jeder Eintrag des Katalogs Texte in beiden Sprachen hat.
- Eine Anleitung in `docs/howto/` sagt: neues Kürzel → Register (Befehl) oder Katalog (ortsgebunden).
- Verworfen: alles ins Register samt Lint-Test über jedes `keydown` (zu groß für das Feature) und eine Liste nur von Hand (veraltet wie die Tabelle in `docs/user-flows.md`, der heute Ctrl+Shift+T und Zoom fehlen).

## Grenzen

- Ist ein anderer Dialog oder ein Popup offen (Suche, „Neue Session“, Kontextmenü …), öffnen weder `?` noch Cmd+/ die Übersicht. Kein Stapeln von Dialogen.
- Ist die Übersicht offen, geht `?` in ihren Filter; Cmd+/ bzw. F1 schließt sie wieder (Umschalter wie Cmd+Shift+G).
- Im Fenster der Startseite geht die Übersicht auch, mit nur den Kürzeln, die dort gelten (ohne Gehe zu, Felder, Raster, Explorer, Board, Terminal).
- Gerade abgeschaltete Befehle (`enabled` false, etwa ohne Claude Code) stehen normal in der Liste, ohne Hinweis: Die Übersicht ist ein Nachschlagewerk, kein Zustand. Befehle mit `visible` false fehlen.
- Nicht Teil des Features: Kürzel belegen oder ändern, drucken oder exportieren, Kürzel von Claude Code selbst.
- Die Tabelle in `docs/user-flows.md` wird korrigiert (Ctrl+Shift+T, Zoom) und bekommt `?` und Cmd+/.

## Tickets

- [01: Initial concept](issues/01-initial-concept.md): Grilling, dieses Dokument
- [02: Katalog und Modell der Übersicht](issues/02-katalog-und-modell-der-uebersicht.md)
- [03: Dialog „Tastenkürzel“](issues/03-dialog-tastenkuerzel.md), blockiert von 02
- [04: Übersicht öffnen](issues/04-uebersicht-oeffnen.md), blockiert von 03
