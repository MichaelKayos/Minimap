# 109: Datei-Port: relative Einträge, Version, `update`, geschlossene Gründe

**What to build:** Der Port `EnvironmentFiles` nimmt Umgebung und relativen Eintrag statt eines absoluten Pfads, gibt beim Lesen eine Version zurück, schreibt gegen diese Version und nennt Fehler als geschlossene Menge von Gründen. Prüfen und Benutzen sind damit ein Aufruf, und ein Adapter in Rust könnte ihn ohne Zwischenschicht erfüllen.

**Type:** task

**Blocked by:** 95

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.1. Plan: [Fundament](../specs/fundament.md), Welle 2.

## Entwurf

- Heute (`src/main/ports/environment-files.ts:7-9`): Aufrufer lösen einen Eintrag zu einem absoluten Ziel auf und geben es zurück. Die Lücke zwischen Prüfen und Benutzen ist Teil des Ports; ein Lesen des Boards kostet je Ticket mindestens zwei Aufrufe (`workflow/read.ts:24-28`).
- Neu: `readText(environment, entry) → { text, version } | { reason }`, `writeText(environment, entry, text, expect: { version } | 'absent' | 'any')`, `update(environment, entry, fn: (text) => string | undefined)` (lesen, ändern, schreiben unter der Sperre des Ziels, mit Wiederholung bei `changed`), `createExclusive`, `makeFolder`, `remove`, `list`. Vorbild: `Vault.process` und `DataAdapter` mit normalisierten relativen Pfaden bei Obsidian (Review 5.2, O1 bis O3).
- `version` ist für Aufrufer undurchsichtig (heute der SHA-256). Kein Aufrufer hasht mehr selbst; `sha256OfText` wird außerhalb des Adapters nicht mehr importiert.
- Gründe als Vereinigung: `missing`, `not-a-file`, `outside`, `too-large`, `not-text`, `locked`, `changed`, `exists`, `failed`. Keine errno-Texte in Ergebnissen (`environment-files.ts:41`, `workflow/read.ts:48`, Fixture `resolve.json` erwartet `ENOENT`/`ENOTDIR`), kein Vergleich auf `.code` bei Aufrufern (`canvas-file.ts:51`, `write.ts:364`, `repo-config.ts:117`, `templates.ts:162`, `setup.ts:234`), keine Meldung von Node an den Nutzer.
- `writing()` ist die einzige synchrone Methode und gilt für den ganzen Prozess: durch ein Ereignis oder eine Abfrage je Umgebung ersetzen.
- Umgestellt werden hier Board (`workflow/*`), Einrichtung (`setup/*`) und Canvas (`explorer/canvas-file.ts`). Der Explorer folgt im eigenen Ticket.
- Zwei Absichten beim Lesen benennen (Kommentar am Port): Lesen zum Anzeigen darf später aus einem Zwischenspeicher kommen, Lesen zum Schreiben nie.

## Abnahmekriterien

- [ ] Kein Aufrufer in `src/main/workflow`, `src/main/setup` und `explorer/canvas-file.ts` hält einen absoluten Pfad der Umgebung, den er an den Port zurückgibt.
- [ ] Kein Vergleich auf `.code` und kein errno-Text außerhalb von `src/main/adapters/`.
- [ ] `sha256OfText` hat außerhalb des Adapters keinen Aufrufer.
- [ ] `update` ist getestet: gleichzeitige Änderung von außen führt zur Wiederholung, nach der Grenze zu `changed`.
- [ ] Die Tests von Board, Einrichtung und Canvas sind grün; E2E-Stufe `fake` ist grün.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.1.
