---
stage: "build"
---

# 55: Dateipfade im Terminal anklickbar

**What to build:** Ein Dateipfad in der Ausgabe einer Session (etwa `src/foo.ts:42` oder `Update(src/foo.ts)`) ist ein Link: Ein Klick öffnet die Datei in der App wie Cmd+P.

**Type:** task

**Status:** ready-for-agent

## Entscheidungen

Aus dem Grilling vom 2026-12-10 (Fragen Q1 bis Q12, Q17).

1. **Was ein Link ist:** Nur Text, der sich zu einer **bestehenden Datei** in der Umgebung auflöst. Relativ (`src/foo.ts`) oder absolut, mit optionalem `:zeile`, `:zeile:spalte` oder `:a-b` dahinter; der Zusatz gehört zum Link. Ordner sind keine Links.
2. **Außerhalb der Umgebung:** Ein Pfad außerhalb der Umgebung bleibt Text, auch wenn die Datei existiert (`C:\Users\…\.claude\settings.json`, `/tmp/x`).
3. **Sessions im Worktree:** Liegt der Worktree neben dem Ordner, liegen ihre Pfade außerhalb der Umgebung und sind nach 2 keine Links; das ändert sich erst, wenn die App Dateien aus solchen Worktrees zeigen kann. Liegt er in der Umgebung (Worktrees von Claude Code unter `.claude/worktrees/<name>`), gelten relative Pfade nur gegen diesen Worktree, ohne Rückfall auf die Wurzel: Ein Link öffnet nie eine andere Fassung der Datei (Entscheidung nach dem Review, 2026-12-10).
4. **Auflösen:** Ein relativer Pfad zuerst gegen den Arbeitsordner der Session (`Session.cwd`, kann ein Unterordner sein), sonst gegen die Wurzel der Umgebung (außer im Worktree, siehe 3). Kennt die App den Arbeitsordner noch nicht, sind relative Pfade keine Links; absolute gelten weiter (Entscheidung nach dem Review, 2026-12-10).
5. **Schreibweise:** `/` und `\` zählen auf jedem System als Trenner. Nicht zum Link gehören umgebende Anführungszeichen, Backticks, Klammern und ein `.` oder `,` am Ende.
6. **Umbruch:** Ein Pfad, den xterm wegen der Breite umbricht (umgebrochene Zeile, `isWrapped`), ist ein Link. Einen Pfad, den Claude Code selbst auf zwei Zeilen setzt, erkennt die App nicht.
7. **Nur bedienbar:** Links gelten nur im Feld (Vollbild). Die Kachel bleibt zum Zusehen.
8. **Darüberfahren:** Unterstrichen, Handzeiger, kein Tooltip.
9. **Klick:** Ein einfacher Klick öffnet, ohne Zusatztaste, wie Web-Links heute.
10. **Wohin:** Wie Cmd+P (`openFound` in `EnvironmentView.vue`): `view.showFile(pfad)` öffnet die Datei in ihrem Feld oder in einem neuen Feld neben der Session; ein maximiertes Feld wird wieder normal; der Explorer zeigt die Datei (`explorer.reveal`).
11. **Prüfen:** Ob die Datei existiert, prüft die App beim Darüberfahren und beim Klick noch einmal. Ist sie beim Klick weg, öffnet nichts, ohne Meldung.
12. **`file://` vom Programm (OSC 8):** Dieselbe Regel: In der Umgebung öffnet die Datei in der App wie in 10, sonst geschieht nichts. Nie an das Standardprogramm des Systems, nie über `app.openExternal`. Web-Links (`http`, `https`) bleiben, wie sie sind, mit Tooltip und Rückfrage.

## Hinweise

- Die Oberfläche kann heute nicht fragen, ob eine Datei existiert: Es fehlt eine Anfrage im Vertrag. Der Hauptprozess hat `stat(environment, entry)` am Port `src/main/ports/environment-files.ts`; die neue Anfrage prüft die Enthaltung wie die anderen Routen und antwortet mit Daten, nicht mit Ausnahmen. Mehrere Kandidaten einer Zeile in einer Anfrage, damit das Darüberfahren nicht je Wort eine Anfrage schickt.
- Den Zeilen- und Spaltenzusatz liest dieses Ticket schon mit (er gehört zum Link); das Springen zur Zeile ist terminal/56.
- Erkennung und Auflösung als reine Funktionen in `src/renderer/src/terminal/` (neben `terminal-links.ts`), testbar ohne xterm.

## Abnahmekriterien

- [ ] Unit-Tests der Erkennung: relativ, absolut (Windows und Unix), `/` und `\`, mit `:zeile`, `:zeile:spalte`, `:a-b`, in `Update(…)`, in Anführungszeichen und Backticks, mit `.` oder `,` am Ende; Text wie `e.g.` oder `v1.2` ist kein Kandidat.
- [ ] Unit-Tests der Auflösung: Arbeitsordner zuerst, dann Wurzel; ein Pfad außerhalb der Umgebung (auch über `..`) wird kein Link.
- [ ] Die neue Anfrage hat einen Routentest: bestehende Datei ja, Ordner nein, fehlend nein, außerhalb der Umgebung nein.
- [ ] Ein Klick auf einen Dateipfad im Feld ruft `view.showFile` mit dem Pfad relativ zur Umgebung und zeigt die Datei im Explorer; in der Kachel geschieht nichts.
- [ ] Ein nach xterm umgebrochener Pfad ist ein Link.
- [ ] Ein OSC-8-Link mit `file://` in der Umgebung öffnet die Datei in der App; außerhalb geschieht nichts; `app.openExternal` wird für `file://` nie gerufen.
- [ ] Web-Links öffnen weiter über `app.openExternal`, die Rückfrage bei abweichendem OSC-8-Text bleibt.
- [ ] Ein E2E-Fall: Die Session gibt einen Pfad aus, der Klick öffnet die Datei im Feld daneben.

## Comments

- 2026-12-10, angelegt aus dem Grilling „Dateipfade im Terminal anklickbar“.
- 2026-12-10, gebaut in Welle 1, Prüfung am Ende: ae017271, c46d4579, 983e814c, aa6d48b5, 551008d3. Neue Anfrage `explorer.filesExist`; Erkennung `src/renderer/src/terminal/path-candidates.ts`, Auflösung `file-paths.ts`, Anbieter `file-links.ts`. Ohne Arbeitsordner in der Umgebung (Worktree, unbekannt) keine relativen Links (Entscheidung 3).
