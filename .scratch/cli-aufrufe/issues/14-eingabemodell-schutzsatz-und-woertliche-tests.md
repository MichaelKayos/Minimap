---
stage: verify
---

# 14: Eingabemodell, Schutzsatz und wörtliche Tests des Prompt-Moduls

**What to build:** In `src/shared/prompts/` das Eingabemodell `PromptInput`, der gemeinsame Schutzsatz mit Kürzen an Zeichengrenzen und die Hilfe für wörtliche Tests; dazu die Aufzeichnung des heutigen Texts jedes Wegs unter `fixtures/prompts/`.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `PromptInput { text, references, images, skills }` als Valibot-Schema in `src/shared/prompts/input.ts`; Verweise mit Pfad, Ausschnitt und Inhalt, Bilder mit Art und Bytes (Magic-Bytes wie heute), Skills mit ID und Anweisung.
  - Prüfung: standard · Unit-Tests des Schemas mit gültigen und ungültigen Teilen · manual
  - Beleg: test · input.test.ts: gültige und ungültige Verweise, Bilder (Magic-Bytes), Skills, fremde Form · 7d8ee0892
- [x] Schutzsatz in `guards.ts` und `clip.ts`: Steuerzeichen und NUL, `--`, Einzelwort, Grenzen je Weg, Überlauf `clip` oder `refuse`; Kürzen nur an Codepunkt-Grenzen mit Kopf, Ende und `[…]`; `PromptReason` als geschlossene Menge der Spec, keine Ausnahme.
  - Prüfung: standard · Unit-Tests je Grund und Kürzen mit Ersatzpaaren und Mehrbytezeichen an der Grenze · manual
  - Beleg: test · guards.test.ts je Grund und Überlauf, clip.test.ts Ersatzpaare und Mehrbytezeichen an der Grenze · 7d8ee0892
- [x] Hilfe `tests/unit/shared/prompts/golden.ts` vergleicht Byte für Byte mit `fixtures/prompts/<weg>/<fall>.<de|en>.txt|json`; neu schreiben nur mit `UPDATE_GOLDEN=1`, sonst schlägt ein Unterschied fehl.
  - Prüfung: standard · Test der Hilfe selbst: Unterschied rot, gleiche Datei grün · manual
  - Beleg: test · golden.test.ts: Unterschied rot, gleiche Datei grün, Schreiben nur mit UPDATE_GOLDEN · 7d8ee0892
- [x] Für jeden Weg aus dem Prompt-Inventar liegt der heutige Text als Aufzeichnung vor (aus dem heutigen Code erzeugt, ohne Änderung), mindestens ein Fall je Weg, mit Verweis, Bild und Skill, wo der Weg sie nimmt.
  - Prüfung: standard · Liste der Wege im Inventar gegen `fixtures/prompts/` verglichen · manual
  - Beleg: test · recordings/paths.test.ts: Zeilen des Inventars gegen Ordner unter fixtures/prompts/ · 7d8ee0892

## Comments

- 2026-12-21 (Umsetzung, Writer): Gebaut in `src/shared/prompts/` `reasons.ts` (`PROMPT_REASONS`, neun Gründe der Spec), `input.ts` (Schema `promptInput`, noch nicht exportiert, bis 15 bis 22 es nehmen; `readPromptInput`, `imageKindOf`: PNG, JPEG, WebP wie beim nativen Chat, kein GIF; Art muss zu den Bytes passen), `clip.ts` (`clip`, `measure`, Marke `\n[…]\n`, Einheit `chars` = UTF-16 wie `MAX_PROMPT` oder `bytes` = UTF-8, ohne `Buffer`; ein Viertel für das Ende wie `managed-context.ts`), `guards.ts` (`guardText`, `guardInput` mit `GuardRules` je Weg, `endOfOptions` für `--` und Einzelwort). Entscheidungen: `\r\n` wird zu `\n`, ein einzelnes `\r` ist ein Steuerzeichen; `!`/`/` am Anfang der PTY ergibt `control-character` (die Spec nennt keinen eigenen Grund); Fehler in Skills ergeben `invalid-reference`, eine Eingabe in anderer Form `unsupported-part`; `placeholder-*` und `locked-part` stehen in der Menge, entstehen aber erst mit 15. Hilfe `tests/unit/shared/prompts/golden.ts` (`compareGolden` rein, `expectGolden` mit `UPDATE_GOLDEN=1`); `.gitattributes` hält `fixtures/prompts/**` als `-text`. Aufzeichnungen aus dem heutigen Code, ohne Änderung an `src`, je Weg ein Test unter `tests/unit/main/prompts/recordings/` (dort, weil die meisten Wege im Hauptprozess liegen und `tests/unit/shared/` in der Typprüfung der Oberfläche steht) (Dokument-Prüfprompt unter `tests/unit/renderer/src/preview/review-prompt.golden.node.test.ts`, PTY-Übergabe unter `tests/unit/main/app/prompt-recordings/pty-delivery.test.ts` wegen der Grenzen der Testzonen); `tests/unit/main/prompts/recordings/paths.test.ts` vergleicht die Zeilen des Inventars mit den Ordnern: Claude-Chat nativ → `claude-chat`, Abgeschlossene Prüfung → `sealed-review`, Anbieter-Turn → `provider-turn` (nur kurze ASCII-Fälle, wegen 13), Inbox → `inbox-managed`, `inbox-legacy`, Autopilot → `autopilot`, `claude --bg` → `claude-bg`, `bg-reply`, Codex `turn/start` → `codex-turn`, Codex-Terminal → `codex-terminal`, agy interaktiv → `agy-interactive`, Ollama → `ollama`, Sitzungs- und Einstiegsvorlagen → `session-templates` (alle 19 eingebauten, de und en), Setup → `setup-templates` (nur `init-session`; die übrigen sind Dateien fürs Projekt, keine Prompts), Commit-Vorschlag → `commit-suggest`, Studio → `studio-clickdummy`, `studio-research`, `studio-interview`, Workflow-Assistent → `workflow-assistant`, Unabhängige Prüfung → `independent-review`, Dokument-Prüfprompt → `review-prompt`, Rat/Mail → `mail-summary`, PTY-Übergabe → `pty-delivery`. Bilder und Skills nur, wo der Weg sie nimmt (Claude-Chat, Codex). Auffällig beim Aufzeichnen (unverändert festgehalten): die Antwort an Hintergrund-Sessions und das Codex-Terminal schützen kein Einzelwort, `agy -i` gar nicht; im Ollama-Fall steht der temporäre Arbeitsordner als `<arbeitsordner>`, und die Werkzeuge im Rumpf kommen aus dem Ersatzregister (`tests/fakes/local-tools.ts`), nicht mit ihrem echten Wortlaut. Autopilot und `agy --print=` sind am Ersatz des Prozesses abgegriffen (`startTicketUnattended` in der Welt von `start-ticket*.test.ts`, `geminiTurns` mit Ersatz für `print`). Alle Aufzeichnungen ließen sich nach Löschen von `fixtures/prompts/` mit `UPDATE_GOLDEN=1` Byte für Byte gleich neu erzeugen. Von den neun Gründen entstehen sechs im Schutzsatz und Eingabemodell; `placeholder-missing`, `placeholder-unknown`, `locked-part` erst mit 15.
- 2026-12-23 (Übergabe zur Prüfung): gebaut in b9294ef3b, 303241409, 9b449768c, 4358b2909, 9a031df90, 56bf7f0fe, f8e36cc54. CI grün auf 7d8ee0892 (Lauf 51204486755). Bekannte Flakes: Windows-Paket-Rauchtest (App nach 15 s nicht beendet) und macOS vitest 15-min-Zeitlimit, beide im Wiederholungslauf grün. Abgehakt 4 von 4; Spalte auf Prüfung (`verify`) gesetzt, Status unverändert.
  - Von Hand prüfen: Zuordnung in `paths.test.ts` einmal mit `prompt-inventar.md` vergleichen (fest im Test).
