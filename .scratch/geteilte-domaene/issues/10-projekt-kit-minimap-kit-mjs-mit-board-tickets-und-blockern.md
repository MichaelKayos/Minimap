# 10: Projekt-Kit: `.minimap/kit.mjs` mit Board, Tickets und Blockern

**What to build:** Ein Skript für Node, gebündelt aus den reinen Lesefunktionen in `src/shared`, das ein geklontes Projekt ohne Minimap abfragt; zuerst mit den Befehlen für Stand, Board, Tickets und Blocker.

**Type:** task

**Blocked by:** 09, 15

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 12 · Entscheidungen 68, 94, 107, 141

**Anforderungen:** A13

Befehle und Form: [Erhebung](../../architecture/research/einordnung/g-projekt-kit.md), Teil 5 bis 7. ADR `0055`. Die Vorlage muss in die gepackte App (`electron-builder.yml`), damit 11 sie schreiben kann.

## Abnahmekriterien

- [ ] `node .minimap/kit.mjs <befehl>` beantwortet `stand`, `board`, `tickets`, `ticket`, `blocker`, `version` und `hilfe`, als Text und mit `--json`; Exit 0, 1 bei unlesbaren Dateien, 2 bei falschem Aufruf.
  - Prüfung: standard · Test gegen ein Projekt unter `fixtures/`, gestartet mit Node allein in einem Ordner ohne `node_modules` · manual
- [ ] Es ist eine lesbare Datei ohne Abhängigkeiten, trägt im Kopf Fassung, Prüfsumme und die Lizenzen der gebündelten Pakete und schreibt nichts.
  - Prüfung: critical · Test: Nach jedem Befehl ist der Ordner unverändert; Kopf im Test geprüft · manual
- [ ] Die Datei enthält keinen Pfad des Baurechners und kein Modul aus `src/shared/i18n/`.
  - Prüfung: critical · Test sucht Pfade und prüft die Modulliste · manual
- [ ] Für alles mit Zustand außerhalb des Ordners (Sessions, Terminals, Autopilot) nennt es als Wort, dass Minimap nötig ist; `--json` führt es unter `needsMinimap`.
  - Prüfung: standard · Test der Ausgabe · manual
- [ ] Ein Build-Befehl erzeugt die Datei; ein Unit-Test vergleicht die eingecheckte Vorlage mit dem Bündel, im Worktree und in der CI gleich, wie bei `npm run diagrams:build`.
  - Prüfung: standard · Unit-Test des Vergleichs · manual
- [ ] Das Board eines geklonten Projekts ist damit ohne Minimap lesbar.
  - Prüfung: review · Wert für das Ziel im Plan nachgeführt · manual

## Comments

- Ort: Befehle in `scripts/project-kit/`, Kopfzeile in `src/shared/project-kit/head.ts`, Vorlage `packages/project-kit/kit.mjs.txt` (`npm run kit:build`), Projekt zum Testen `fixtures/project-kit/`. Die Endung `.txt`, weil die Vorlage hier Daten ist: So braucht kein Prüfer (oxlint, ESLint, oxfmt, fallow) eine Ausnahme. Größe: 123 KB lesbar.
- Grenzen des Boards: 500 Bereiche und 2000 Tickets je Bereich gelten im Kit nicht, eine stille Kürzung wäre hier eine falsche Antwort. Es gelten dieselbe Grenze je Datei (1 MB, UTF-8) und die Abweisung von Verweisen, die aus dem Projekt führen: Ein fremder Klon könnte sonst etwa einen Schlüssel aus dem Benutzerordner in die Ausgabe holen. Abgewiesenes steht mit Grund unter `problems`, auch ein ganzer Bereich (das Board übergeht ihn still).
- Das Projekt ist immer der Ordner über `.minimap/`, nicht der Arbeitsordner des Aufrufs.
- Ein neuer Befehl (17) ist ein Modul unter `scripts/project-kit/commands/` und eine Zeile in dessen `index.ts`; Lizenzen neuer Pakete nimmt der Bau selbst in den Kopf. Pull Requests in `stand` und `blocker` (Erhebung, Teil 6) fehlen noch, weil ihr Parser erst mit 12 da ist.
- Sprache der Ausgabe: deutsch, wie die Namen der Befehle; vom Nutzer am 25. Dezember bestätigt (E246). Gilt auch für 17.
- Befunde des Reviews: Findet sich ein Bereich, eine Spalte oder ein Ticket nicht und kann Unlesbares der Grund sein (`workflow.json`, Basisordner, der Bereich, sein `issues/`), endet der Befehl mit 1, sagt „ist offen“ (`error` in `--json`) und nennt die Dateien; sonst bleibt es 2. Ein unlesbarer Blocker trägt `unreadable: true` statt `missing: true`. Auch der Harness steht unter `needsMinimap`.
- Die Parser in `src/shared/workflow/markdown.ts` und `ticket-body.ts` laufen linear, auch für das Board der App. Alt gegen neu verglichen: alle 2878 Markdown-Dateien unter `.scratch/` und `fixtures/project-kit`, davon 2343 Tickets, die Texte in `fixtures/workflow` und 400 000 zufällige: kein Unterschied. Dateien nahe 1 MB (Klammern, Codezäune) brauchen unter 1 s.
- KIT-N1 behoben (25. Dezember 2026): `featureInfo` prüft `autopilot` mit einem am Anfang verankerten Ausdruck statt mit einem quadratischen Ersetzen. Alt gegen neu verglichen: 2980 Markdown-Dateien unter `.scratch/` und `fixtures/` und 300 000 zufällige Werte ohne Unterschied; 200 000 Leerzeichen im Zeittest unter 1 s statt über 20 s.
