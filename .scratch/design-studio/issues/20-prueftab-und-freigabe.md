---
stage: verify
---

# 20: Stufe 3: Prüftab mit Freigabe

**What to build:** Einen isolierten Prüftab, den die Session des Prototyps nach Freigabe beobachten oder bedienen darf, über das Gateway und den MCP-Server „studio“ aus 24 (Q19, S4, S10).

**Type:** task

**Blocked by:** 06, 17, 24

**Status:** ready-for-agent

Bezug: [Spec](../spec.md) (S4, S9, S10), [Konzept](../specs/design-studio.md) §8, [Spike 06](../research/spikes/06-mcp-config.md) §2.3, §3, §7, §8.

## Abnahmekriterien

- [x] Vor dem Bau gemessen und im Ticket festgehalten: Wecken einer gestoppten Session über `claude attach <kurze ID>` behält `--mcp-config` aus den gespeicherten Optionen; Verhalten von `claude`, wenn die Konfigurationsdatei beim Wecken fehlt; die Flag-Kombination des nativen Claude-Wegs aus 24 listet `mcp__studio__*` in `init.tools`.
- [x] Dialog „Prüftab freigeben“ mit „Nur beobachten“ und „Lesen und testen“ auf einer gebundenen Identität; neuer Umfang braucht neue Freigabe, ohne Neustart der Session.
- [x] Prüftab-Aktionen ohne Freigabe `no-approval`, nach Ablauf (höchstens 15 Minuten) `approval-expired`, nach Widerruf `approval-revoked`; `report_result` geht danach weiter (Test).
- [x] Crash der Session und neuer Start beenden die Identität (`revoked`, `superseded`) und damit die Freigabe; Wechsel der Umgebung und Schließen des Fensters beenden nur die Freigabe, die Identität bleibt (S10). Danach keine Eingaben mehr in den Prüftab.
- [x] Der Prüftab hat eine eigene flüchtige Gast-Session mit der Quellpolicy aus 11 und zählt zu den acht Tabs des Fensters (S13).
- [x] App-geprüfte Belege zeigen Herkunft, Zeit und Viewport.
- [ ] Fähigkeit „MCP“ je Anbieter: Claude Terminal (nur vom Studio gestartete Sessions) und Codex an; Claude nativ mit seinem Anbieter aus PR 20; Antigravity aus bis zur Live-Prüfung mit `agy acp`. Ohne Fähigkeit ist „Prüftab freigeben“ aus, der Grund steht als Wort, für fremd gestartete Terminal-Sessions mit „Neue Session …“ (N15).

## Comments

- 2026-12-12: nach Spikes 03–07 überarbeitet und triagiert. Spike 06 ist für Claude und Codex grün (S4); das Kriterium „Entfällt, wenn 06 nicht grün ist“ ist damit gegenstandslos und entfernt. Neu: Blocker 24 (Gateway und Identität entstehen dort), die drei offenen Messungen aus Spike 06 als erstes Kriterium.
- 2026-12-12: gebaut in Welle 9 (Branch feature/design-studio-20, Commits 5ebd12526, d3056e32b, a811ac66d, 0a3a6c9d8, eb0cc8724; Merge 47d0bc25c), Prüfung am Ende. Messung Kriterium 1 mit claude 2.1.346 (Windows): attach behält --mcp-config, frisches Token eingelöst; fehlt die Konfigurationsdatei beim Wecken, endet die Session (anders als Spike 06 §2.3), darum wird die Datei einer gebundenen Session nie gelöscht, ein leeres Token beendet den Zugang; im nativen Flag-Satz steht mcp__studio__* in init.tools, --allowedTools filtert die Liste nicht, nur das Gateway sperrt. Abweichungen: 8 statt fünf Tabs (S14), zusätzliche Gründe outside-scope und no-check-tab; eine geschlossene Pipe widerruft die Identität. Offen: Werkzeuge antworten hidden, solange der Prüftab nicht vorne ist; press und isolierter Speicher nur gegen den Fake; Claude nativ und Codex nach #34.
- 2026-12-13: zur Prüfung (Übergabe feature/design-studio, Stand nach Merge von main #40 und #43). `npm run check`: 9992 Tests bestanden, 2 Zeitüberschreitungen unter Last (setup.test.ts, lint/typbasiert.test.ts), beide allein grün; Build, Budget und fallow grün. `npm run quality:change -- --base acf3455b`: keine neuen Befunde. E2E fake: 216 bestanden, 1 übersprungen (Canvas-Fall einmal in CI Windows 1/3 rot, lokal grün). E2E real (`--stage=real`): 31/31 vor der Politur. Politur gegen den Clickdummy bei 1280 und 1030 px (ein Primärknopf je Ansicht, Fehler rot, Dialoge einheitlich). Offen: deferred (Codex und Claude nativ nach PR 34).
