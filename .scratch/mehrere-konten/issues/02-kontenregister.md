---
stage: verify
---
# 02: Kontenregister

**What to build:** Minimap hält je Claude-Konto eine eigene Instanz mit Namen, Konfigurationsordner und gehashter Kontokennung in den App-Daten und übernimmt den heutigen Ordner als erstes Konto.

**Type:** task

**Status:** ready-for-agent

**Plan:** [Entwurf](../specs/konten.md) Q2, Q6, Q9, Q18, D2, D3 · [ADR 0037](../../../docs/adr/0037-konten-als-eigene-konfigurationsordner.md)

## Abnahmekriterien

- [x] Nach dem Update gibt es genau ein Claude-Konto mit dem Ordner, den `claudeDir()` vorher aufgelöst hat (D2), mit der bisherigen Instanz-ID `claude` (D3). Bestehende Sessions, Bindungen und Ordnerregeln gelten unverändert.
  - Prüfung: review · Migration mit Testdaten, alte Instanz-ID bleibt auflösbar · manual
- [x] Ein Konto speichert nur Name, Anbieter, absoluten Ordnerpfad und die gehashte Kontokennung, gelesen mit Valibot. Unlesbare Einträge fallen weg, ohne die übrigen zu verlieren.
  - Prüfung: standard · Unit-Test mit kaputtem Eintrag · manual
- [x] Jede Instanz bekommt eine eigene, stabile Instanz-ID. Zwei Konten mit demselben Ordner lehnt das Register mit Grund ab.
  - Prüfung: standard · Unit-Test doppelte ID und doppelter Ordner · manual
- [x] Haben zwei Ordner dieselbe Kontokennung, hat der zweite den Zustand `duplicate` mit dem Namen des ersten und wird beim Start nicht angeboten (Q18).
  - Prüfung: standard · Unit-Test mit zwei Ordnern gleicher Kennung · manual
- [x] Minimap schreibt nichts in einen Konfigurationsordner und liest dort keine Anmeldedaten.
  - Prüfung: critical · Lint- oder Unit-Test gegen Schreibzugriffe im Adapter, Review · manual

## Comments

2026-12-20: Übergabe an den Autopilot.

2026-12-23: Mit dem Code nach dem Merge von main (`e828d7da6`) abgeglichen, Kriterien und Blocker angepasst (Entwurf, D1 bis D11).

2026-12-23: Gebaut in Welle 1, Prüfung am Ende. Commits `0eb2f2e0c`, `3be1ad926`, `700569a59`, `07c43ee45`, `70a372ead`. Volle Web-Typprüfung und alle Fenstertests liefen lokal wegen des Speichers nicht, sie kommen aus der CI. Offen für 04 und 07: Die Kontokennung setzt noch niemand, `duplicate` nach Kennung greift erst dann.

2026-12-24: Prüfung: alle Kriterien erfüllt, belegt in `tests/unit/shared/accounts/register.test.ts`, `tests/unit/main/providers/accounts.test.ts`, `tests/unit/main/app/account-migration.test.ts` und `tests/lint/konfigurationsordner.test.ts`. Nach der Prüfung ergänzt: Ein entferntes und mit demselben Ordner wieder eingetragenes Konto bekommt seine alte Kennung (`3cd74d0d3`), Chats, Inbox-Threads und Standardkonto passen dann wieder. Grenze: Derselbe Ordner über einen Symlink gilt als neu. `CI grün` auf `9f9dceb29` (Lauf 51530868447: Unit-Tests, ganze E2E-Suite und Coverage unter Linux, Plattform-Tests unter Windows; für macOS war bei GitHub kein Rechner frei).
