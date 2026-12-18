---
stage: verify
---
# 14: Ereigniskatalog im Vertrag

**What to build:** Der Kern veröffentlicht eine geschlossene Liste typisierter Ereignisse als Einträge des Vertrags. Jedes Ereignis entsteht an genau einer Stelle über einen Port `EventSink`. Fenster abonnieren es über `window.minimap.events.on` (Q29–Q31, Q34, ADR 0027).

**Type:** task

**Blocked by:** 05, architecture/113

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), [Architektur](../specs/architektur.md). Abschnitt 9.

## Abnahmekriterien

- [x] `src/shared/contract/events/` mit den ersten Ereignissen, je mit Valibot-Schema und `clients`: `session.status-changed`, `session.ended`, `ticket.created`, `ticket.moved`, `environment.opened`, `environment.closed`, `terminal.ended`, `files.changed` (gebündelt wie der Wächter). Die genaue Liste legt das Ticket mit einer Tabelle „Ereignis → Stelle im Kern“ fest.
  - Beleg: test · tests/lint/ereignisse-des-kerns.test.ts; Tabelle „Ereignis → Stelle im Kern“ in docs/ereignisse.md grün im Endlauf · ac755f044
- [x] Ein Lint-Test prüft die Regeln für alle Einträge: Name `<bereich>.<was-geschah>`, Nutzlast nur aus Kennungen, Marken und Picklisten, kein freier Text, keine Inhalte.
  - Beleg: test · tests/lint/ereignisse-des-kerns.test.ts („Regeln für jeden Eintrag“) grün im Endlauf · 74ffea994
- [x] Port `EventSink` vergibt `id` und `at`. Keine Route veröffentlicht am Sink vorbei; ein Lint- oder Unit-Test hält das fest.
  - Beleg: test · tests/unit/main/page/event-sink.test.ts, tests/event-sink/conformance.ts; ereignisse-des-kerns.test.ts („nur der Sink“) grün im Endlauf · 48e701737
- [x] Abo in der Oberfläche über `window.minimap.events.on`; das Abo endet mit dem Bereich der Verbindung. Ein Test mit dem echten Router zeigt Reihenfolge und Ende.
  - Beleg: test · tests/unit/main/ipc/events-round-trip.test.ts (echter Router, Reihenfolge und Ende mit dem Bereich) grün im Endlauf · 0aecf53cd
- [x] Ein Katalog der Ereignisse in der Doku entsteht aus der Laufzeitbeschreibung (Manifest aus ADR 0014), nicht von Hand.
  - Beleg: commit · docs/ereignisse.md aus dem Manifest erzeugt (Katalog-Leser) · 74ffea994
- [x] Keine hochfrequenten Ereignisse: Terminal-Ausgabe und Tastendrücke stehen nicht im Katalog.
  - Beleg: test · ereignisse-des-kerns.test.ts („Terminal-Ausgabe und Tasten stehen nicht im Katalog“) grün im Endlauf · 74ffea994

## Comments

2026-12-17 (Orchestrator): Triage durch den Nutzer: im Lauf von implement-feature für PR #49 (Bereich erweiterungen mit architecture/112–115).

2026-12-17 (Orchestrator): gebaut in Welle 14 (Lauf PR #49), Prüfung am Ende. Commits 0aecf53cd, 48e701737, ac755f044, 74ffea994, 7815ea14c. Acht Ereignisse (session.status-changed, session.ended, ticket.created, ticket.moved, environment.opened/closed, terminal.ended, files.changed), Katalog in docs/ereignisse.md aus dem Manifest, Lint-Test ereignisse-des-kerns. check:fast: Vitest 12729 grün; tsc, vue-tsc, oxlint einzeln grün; quality:change und fallow-Grenzen ohne Befund. Geänderte Erwartung: contract-clients.test.ts (events.subscribe ist freigeschaltet). **Offene Produktfrage für die Abnahme:** ticket.* melden nur Schreibvorgänge der App (nicht direkte Dateiänderungen durch Agenten, nicht das „Erste Konzept“ aus write-feature.ts); files.changed nur für im Explorer gezeigte Ordner; session.* nur, solange die Abfrage läuft (offenes Fenster). Die ESLint-Regel componentApi lässt `api.events.on` in Komponenten nicht zu (Stores dürfen).

2026-12-18 (Orchestrator): Übergabe in die Prüfspalte, 6 von 6 Kriterien abgehakt. Endergebnisse (lokal, Linux, seriell, HEAD 6be2c25db): format, typecheck (mit vue-tsc), oxlint und ESLint (in Teilen) sauber; quality:static sauber; quality:change --base origin/main ohne Befund; Vitest node 10042 (26 übersprungen), node-io 159, dom 4004, renderer-node 2927, ssr 167, clickdummy 44, lint 453; build mit Budget, build:e2e grün; E2E (Fake) 176/176. CI (Hilfszweig ci/erweiterungen-bau): Linux, macOS und ESLint grün; Windows grün, der Test des MCP-Server-Modus nach d705df8a7; letzter CI-Lauf 50238128742 auf 6be2c25db ganz grün (Linux, macOS, Windows mit MCP-Server-Modus, ESLint). Nicht gelaufen (Speicher): `npm run check` mit Coverage in einem Zug und `check:full` (gepackte Fuses). Flakes: preview-watch unter Windows (unverändert), Zeitpunkt der Zustellung der Inbox unter Windows (`delivery.test.ts`, im zweiten Lauf grün). Produktfrage aus dem Bau bleibt für die Abnahme: `ticket.*` melden nur Schreibvorgänge der App, `files.changed` nur für gezeigte Ordner, `session.*` nur bei offenem Fenster. Von Hand prüfen: nichts Eigenes. Offene P2: Beschreibungen der Ereignisse deutsch, die der MCP-Werkzeuge englisch; Ereignis „Erweiterung an/aus“ (Q29) fehlt; E2E für ein Abo des Fensters über den Router fehlt.
