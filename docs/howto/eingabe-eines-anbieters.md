# Eingabe eines Anbieters im Terminal erkennen

Minimap tippt einen Auftrag (Workflow, Studio, Remote Control) nur dann in eine laufende Terminal-Session, wenn es ihre leere Eingabe am Bildschirm erkennt, und schickt Enter erst, wenn genau der Auftrag darin steht. Prüfnotizen und Fragen zu einem Dokument fügt es nach derselben Prüfung nur ein; Enter drückt der Mensch. Woran es die Eingabe erkennt, steht als Daten je Anbieter in `src/shared/rename/prompt-patterns.ts`. Ohne Eintrag antwortet jeder dieser Wege mit einem geschlossenen Grund und tippt nichts; für Prüfnotizen ist die Session kein Ziel. Heute gibt es nur den Eintrag für Claude Code.

## Schritte

1. **Aufnehmen**, mit der echten CLI des Anbieters, angemeldet, in einem leeren Testordner. Das Programm normal bedienen; Strg+] speichert das Bild und beendet es:
   - leere Eingabe: `node scripts/fixtures/record-prompt-screen.mjs fixtures/prompt-screen/<anbieter>/leer.json -- <programm>`
   - Eingabe mit Text, mehrzeilig eingefügt und nicht gesendet: dasselbe mit `text.json` und `--text='<der Text>'`
   - laufender Zug mit leerer Eingabe: dasselbe mit `lauf.json`

   Zeigt der Anbieter den Namen der Session an der Eingabe, dazu `--name='<Name>'`. `<anbieter>` ist die Kennung der Instanz (`codex`, `gemini`). Eine Aufnahme nie von Hand schreiben oder erraten.
2. **Anonymisieren:** Pfade, Namen und Konto in den Aufnahmen durch gleich lange Platzhalter ersetzen.
3. **Eintrag** in `promptPatterns` ergänzen, mit den Feldern von `PromptPattern`: Zeichen vor der Eingabe, Spalte der Schreibmarke, die Zeilen darüber und darunter, die Anfänge, die der Anbieter als Befehl liest (und welche davon ein Workflow trotzdem schicken darf), und der Ort, unter dem die Liste des Anbieters eine Session im Terminal der App nennt.
4. **Prüfen:** `npx vitest run tests/unit/renderer/src/terminal/prompt-recordings.test.ts`. Der Test spielt die drei Aufnahmen jedes Eintrags ab und scheitert, wenn eine fehlt.

## Grenzen

- Getippt wird nur in eine Session, die Minimap als Terminal-Session führt und deren Liste sie als *frei* nennt. Codex läuft heute als Shell ohne Session; ein Eintrag allein macht es dort nicht erreichbar.
- Sieht die Eingabe eines Anbieters so aus, dass die Felder sie nicht beschreiben (etwa ein Rahmen, der auch rechts neben dem Text steht), braucht es ein neues Feld in `PromptPattern`.
- `/rename` tippt Minimap nur in Claude Code; der Eintrag ändert daran nichts.
