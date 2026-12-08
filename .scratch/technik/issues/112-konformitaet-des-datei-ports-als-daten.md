# 112: Konformität des Datei-Ports als Daten

**What to build:** Die Tests für Lesen und Schreiben des Datei-Ports sind TypeScript mit `vi.mock`. Eine zweite Implementierung kann sie nicht wiederverwenden. Die Fälle werden Daten, und ein Läufer führt sie gegen eine Fabrik des Adapters aus.

**Type:** task

**Blocked by:** 109, 105

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.1. Plan: [Fundament](../specs/fundament.md), Welle 2.

## Entwurf

- Je Fall: Ausgangsbaum (Dateien, Verweise, Modi), Aufruf, erwartetes Ergebnis und erwarteter Baum danach. Muster: `resolve.json` (Baum plus Fälle).
- Der Läufer nimmt eine Fabrik `(root) => EnvironmentFiles` und einen Temp-Ordner; heute läuft er gegen den Node-Adapter.
- Abgedeckt: lesen (fehlt, Ordner, zu groß, kein Text, BOM, CRLF), schreiben (`version`, `absent`, `any`, geändert), `update`, anlegen, entfernen, auflisten, Verweise nach außen und zurück.
- Der Kommentar in `71` sagt, Pfade hinaus und zurück zählten nicht mehr; der Fall `link-out/back/a.ts` in `resolve.json` wird als Eintrag aufgelöst. Klären, was gelten soll, und Fall oder Kommentar berichtigen.

## Abnahmekriterien

- [ ] Die Fälle liegen als JSON im gemeinsamen Fixture-Ordner.
- [ ] Der Läufer ist nach einer Fabrik parametrisiert und läuft in `npm test` gegen den Node-Adapter.
- [ ] Der Fall „hinaus und zurück“ ist entschieden und dokumentiert.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.1.
