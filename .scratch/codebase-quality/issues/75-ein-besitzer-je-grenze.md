# 75: Ein Besitzer je Grenze: fallow für Richtungen, ESLint für Modul-Listen

**What to build:** Richtungen zwischen Zonen prüft nur fallow, ESLint nur noch die Listen erlaubter Module aus einer Tabelle; `eslint.config.js` unter 450 Zeilen.

**Type:** task

**Blocked by:** 74

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 0.4. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 7 und 5.2. **Was:** Die Richtungen zwischen den Zonen prüft nur noch fallow (`.fallowrc.jsonc`); die doppelten Regeln in `eslint-plugin-boundaries` entfallen. ESLint behält die Listen erlaubter Module (`electron`, `node:fs`, `node-pty`, …), erzeugt aus einer Tabelle `{ Modul → erlaubte Globs }`, statt in neun Blöcken wiederholt. Das Modell der Oberfläche ist in beiden Werkzeugen dasselbe (Zone für `composables/`; `canvas/`, `preview/`, `search/` als reine Module). Die Regeln für `src/main/features/*` fallen weg (siehe Paket 2.8).

## Abnahmekriterien

- [ ] Jede Richtung steht in genau einem Werkzeug; eine Tabelle in `docs/architecture.md` sagt, welches.
- [ ] Je Richtung ein Test, der einen Verstoß in einer erfundenen Datei findet.
- [ ] `eslint.config.js` hat unter 450 Zeilen; die Meldungen von `npm run lint` für die echten Dateien sind vorher und nachher gleich (Vergleich im Ticket).

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 0.
