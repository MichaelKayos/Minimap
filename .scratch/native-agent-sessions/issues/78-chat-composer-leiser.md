---
stage: verify
---

# 78: Chat und Composer leiser und im Design-System

**What to build:** Der Chat einer nativen Session endet ohne „Task completed“-Zeile, zeigt unter Nachrichten kleine Symbolknöpfe, setzt Codeblöcke kopierbar ab, hat keinen eigenen Hintergrund, und der Composer samt Menüs nimmt die Farben der Oberfläche.

**Type:** task

**Status:** ready-for-agent

Rückmeldung aus der Nutzung (18. Dezember 2026), mit zwei Bildern: „Task completed“ zu laut, Knöpfe unter der Nachricht stoßen an die letzte Zeile, Codeblöcke ungestaltet, Berechtigungsmenü mit übereinanderliegendem Text, Hintergrund des Chats in der Seitenleiste, Composer in fremden Grautönen. Umsetzung in PR #117.

## Abnahmekriterien

- [x] Ein fehlerfreier Lauf endet ohne sichtbaren Satz, nur mit einem leisen Haken in `hidden`; der Satz steht für Vorleser im Status und als Titel. Läufe mit Fehlern oder Wiederholung zeigen ihren Satz wie bisher.
  - Prüfung: standard · Haken statt Zeile, Wort im Status · manual
  - Beleg: test · `NativeChat.test.ts` findet „Auftrag abgeschlossen“ weiter im Status, `NativeActivity.test.ts` grün · eccd08b17
  - Beleg: screenshot · ![Haken unter dem Lauf](assets/78-chat-composer-leiser-6.png) · 98998cf1a
- [x] Kopieren, Als Markdown speichern, Bearbeiten, Antworten und Abzweigen stehen als kleine Symbolknöpfe mit Namen und Titel aus dem Katalog unter der Nachricht, ohne die letzte Zeile zu berühren.
  - Prüfung: standard · Knöpfe in eigener Zeile, Name per Tastatur erreichbar · manual
  - Beleg: test · `NativeTranscript.test.ts` (Kopieren über `.tools .copy`, Antworten als letzter Knopf) grün · eccd08b17
  - Beleg: screenshot · ![Leiste unter der Antwort](assets/78-chat-composer-leiser-1.png) · 98998cf1a
- [x] Codeblöcke in Antworten sind eingelassen abgesetzt (Rand, Abstand, Code in 12 px ohne Umbruch) und haben oben rechts einen Kopierknopf, der unter der Maus oder mit dem Fokus erscheint und „Kopiert“ meldet.
  - Prüfung: standard · Kopiert nur den Code · manual
  - Beleg: test · `NativeTranscript.test.ts` „kopiert einen Codeblock der Antwort über seinen eigenen Knopf“ grün · eccd08b17
  - Beleg: screenshot · ![Codeblock mit Knopf](assets/78-chat-composer-leiser-2.png) · 98998cf1a
  - Beleg: screenshot · ![Nach dem Kopieren](assets/78-chat-composer-leiser-3.png) · 98998cf1a
- [x] Das Berechtigungsmenü zeigt jeden Eintrag mit seiner Beschreibung ohne Überlagerung; die anderen Menüs des Composers (Modell, Kontext, „+“) behalten ihre Maße.
  - Prüfung: standard · Menüs geöffnet und angesehen · manual
  - Beleg: screenshot · ![Berechtigungsmenü](assets/78-chat-composer-leiser-4.png) · 98998cf1a
- [x] Der Chat malt keinen eigenen Hintergrund; in der Seitenleiste nimmt er deren Fläche.
  - Prüfung: standard · Hintergründe der Vorfahren · manual
  - Beleg: befehl · `dev:web` mit `?sidebar=approval`: von `.history` bis `body` malt nur `body` · 98998cf1a
  - Beleg: screenshot · ![Chat in der Seitenleiste](assets/78-chat-composer-leiser-5.png) · 98998cf1a
- [x] Composer und seine Menüs nehmen `--surface`, `--line`, `--muted` und `--hover` statt eigener Grautöne; der gewählte Menüeintrag `--selected`.
  - Prüfung: standard · Token-Diff · manual
  - Beleg: commit · `--composer-*` in `tokens.css` zeigen auf die Farben der Oberfläche · 1133b2146
- [x] Alles oben ist in der echten App mit einer nativen Session gesehen (`npm run live`), breit und in der Seitenleiste.
  - Prüfung: critical · Bilder aus der Live-App · manual
  - Beleg: screenshot · ![Antwort mit Codeblöcken und Haken, breit](assets/78-chat-composer-leiser-7.png) · 33b68253e
  - Beleg: screenshot · ![Leiste und Kopierknopf unter der Maus](assets/78-chat-composer-leiser-8.png) · 33b68253e
  - Beleg: screenshot · ![Codeblock nach dem Kopieren](assets/78-chat-composer-leiser-9.png) · 33b68253e
  - Beleg: screenshot · ![Berechtigungsmenü mit allen fünf Stufen](assets/78-chat-composer-leiser-10.png) · 33b68253e
  - Beleg: screenshot · ![Chat in der rechten Seitenleiste](assets/78-chat-composer-leiser-11.png) · 33b68253e
  - Beleg: befehl · in der Seitenleiste malt von `.history` aufwärts nur `.right-sidebar` (`rgb(21, 25, 31)`) · 33b68253e

## Comments

- 2026-12-19: Umgesetzt in PR #117 (Branch `chat/composer-polish`). `vue-tsc` ohne neue Fehler, Unit-Tests der Sitzungskomponenten und `MarkdownView.*` grün, `npm run quality:change` ohne neue Befunde. CI grün auf 522e9d1ba (Lauf 50431825488, nach einer Wiederholung wegen testarchitektur/81). CI grün auch auf 33b68253e (Lauf 50438233740, mit eccd08b17).
- 2026-12-19, offen: Das letzte Kriterium fehlt. Alle Bilder stammen aus `dev:web` mit Beispieldaten, nicht aus der Electron-App. `npm run live` lief schon für eine andere Session (pid 46308) und wurde nicht beendet. Darum bleibt das Ticket außerhalb der Prüfspalte.
- 2026-12-19, Grenzen: Die Lesesicht teilt das Profil `chat` und behält ihre Zeilennummern (`pre:has(.line)`); die Regeln für Codeblöcke stehen nur in `NativeMessage.vue`. Code im Chat bleibt ohne Syntaxfarben, siehe 79. Der Haken ohne sichtbares Wort steht als „The Quiet End Rule“ in `DESIGN.md`.
- 2026-12-19, Live-App: eigene Instanz (`npm run live` mit eigenem TEMP und Port 9444, frisches Profil, Testordner ohne Repo), eine neue native Session mit Claude Code in „Nur lesen“ und einer reinen Textantwort. Die fremde Live-App (pid 46308) blieb unberührt. Kopieren meldet im Hintergrundfenster „Kopieren fehlgeschlagen“, wie jeder Kopierknopf: Die Zwischenablage schreibt nur das Fenster mit Fokus (`routes/clipboard.ts`); mit Fokus „Kopiert“. Code erscheint in Cascadia Mono 400 bei 12 px; der kräftige Eindruck kommt von der Schrift selbst, nicht vom Gewicht.
- 2026-12-19: Umnummeriert von 55 auf 78; die Nummer war im Bereich doppelt vergeben (M15 und main).
