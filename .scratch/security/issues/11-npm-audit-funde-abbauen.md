---
stage: verify
---

# 11: Funde von npm audit abbauen

**What to build:** So wenige Funde in `npm audit` wie möglich, ohne ein Werkzeug zu brechen; was bleibt, ist begründet.

**Type:** task

**Status:** claimed

## Abnahmekriterien

- [x] `npm audit --omit=dev` meldet nichts.
- [x] Jeder verbleibende Fund steht mit Grund und Bedingung in `docs/abhaengigkeiten-aktualisieren.md`.
- [ ] Jedes Werkzeug mit geänderter Unterabhängigkeit wurde ausgeführt.
- [ ] Der Paketbau unter Windows und Linux ist grün.

## Comments

### 23.12.2026: 16 Funde auf 9, in der App keiner

- Behoben: `hono` 4.13.23 → 4.13.27 (der einzige Fund in der App), `semver` 7.7 in `app-builder-lib`, `minimatch` 10 in Stryker und `eslint-plugin-tsdoc`. Sonst kommt kein Paket dazu, elf doppelte oder veraltete Einträge fallen weg.
- Nicht behoben: `plist` und `minimatch` in TypeDoc. Beide Overrides waren gebaut und sind zurückgenommen: `app-builder-lib` und `typedoc` brachen damit beim Start.
- `npm run build:win`: Exit 0. `code-doku.test.ts`, `doc-kommentare.test.ts`, `abhaengigkeiten-exakt.test.ts` und die MCP-Tests unter `tests/unit/main/adapters`: bestanden.
- Stryker: Der Probelauf mit `--mutate src/shared/terminal/shell-quote.ts` lief in die Frist für den ersten Testlauf (5 min), also kein ganzer Lauf. Ob das vorher auch so war, ist nicht geprüft. Stattdessen verglichen: `minimatch` 10 und 11 mit den Mustern aus `stryker.config.mjs` über alle Dateien, 1.656.072 Vergleiche ohne Abweichung.
- Offen: Das Linux-Paket baut die CI des Pull Requests (Job „E2E (Linux) / Paket“); das Kriterium zum Paketbau ist erst mit diesem Lauf erfüllt. Ein Paket für macOS ist nicht gebaut. Das Kriterium zu den Werkzeugen bleibt wegen Stryker offen.
