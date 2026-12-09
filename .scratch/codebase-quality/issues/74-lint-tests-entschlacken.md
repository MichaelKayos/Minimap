# 74: Lint-Tests entschlacken: Deckel als Zahl, keine festen Pfade, Budget am gebauten Paket

**What to build:** Die Tests unter `tests/lint/` brechen nicht mehr bei einem reinen Umzug: Deckel als Zahl, keine festen Pfade, das Einstiegsbudget misst den gebauten Einstieg.

**Type:** task

**Blocked by:** 71

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 0.3. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 7 und 1. **Was:** Urteile je Datei in `tests/lint/`:

| Datei | Urteil |
|---|---|
| `abhaengigkeiten-exakt`, `anker-mit-rueckfall`, `fixtures-ort`, `gestaltung`, `pfade-im-buendel`, `typbasiert`, `zustand-auf-modulebene`, `ohne-typen.ts` | bleiben |
| `feste-texte` | bleibt vorerst; die Liste der Ausnahmen wird nach Muster statt nach Dateipfad geführt |
| `komponenten-ohne-schreiben`, `luecken-der-regeln`, `schichten-der-oberflaeche` | bleiben; importieren ihre Listen aus `eslint.config.js`, statt sie zu kopieren; `luecken-der-regeln` und `grenzen` teilen eine Tabelle von Fällen |
| `einstiegsbudget` | bleibt, zieht zu den Unit-Tests der Skripte; das Budget misst den gebauten Einstieg (`out/renderer/assets/index-*.js`) und die verbotenen Pakete, nicht Quellbytes |
| `unterdrueckungen` | Deckel als Zahlen (Dateien und Summe), nicht als Liste von Schlüsseln |
| `e2e-treiber` | wird zu `no-restricted-imports` auf die Namen des Geschirrs |
| `gebuendelte-pakete` | die Liste entsteht aus dem Build, statt dreimal gepflegt zu werden |
| `fenster-tasten`, `grenzen`, `speicher-der-oberflaeche` | kürzen: Listen „früherer“ Dateien und die Fälle für das nicht vorhandene `src/main/features/` streichen; Probedateien per Glob wählen |
| `oberflaeche-links`, `session-namen` | löschen (die Regel selbst läuft in `npm run lint`; die Session ohne Titel prüft ein Komponententest) |
| `reduzierte-bewegung` | eine globale Regel für `prefers-reduced-motion` in den Stilen der App, dann löschen |

## Abnahmekriterien

- [ ] Probe: In einem Arbeitsbaum wird eine beliebige Datei unter `src/main` und eine unter `src/renderer/src` umbenannt und ihre Importe angepasst; `npx vitest run --project lint` und `npm run quality` bleiben ohne weitere Änderung grün. Die Probe wird verworfen.
- [ ] Kein Test unter `tests/lint/` enthält ein Literal eines Pfads unter `src/`, außer als Glob oder als erfundene Datei für einen Regeltest.
- [ ] Das Budget für den Einstieg schlägt an, wenn `@xyflow/vue` oder `shiki` im Einstieg landet oder der gebaute Einstieg über der Toleranz wächst (je ein Test).

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 0.
