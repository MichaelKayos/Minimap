# 123: Ereignisse in `definePlugin`, Katalog aus Kern und Erweiterungen

**What to build:** `definePlugin` bekommt ein Feld `events` mit Einträgen aus `coreEvent()`. Der Katalog (`coreEvents`, Manifest, Journal-Leser, Typenpaket) entsteht aus den Ereignissen des Kerns und denen aus `corePlugins`. Eine abgeschaltete Kern-Erweiterung meldet nichts, und ihre Ereignisse fehlen im Katalog zur Laufzeit.

**Type:** task

**Status:** ready-for-agent

Plan: [Ereignisse je Erweiterung, Workflows und Git](../specs/ereignisse-workflows-git.md) (E1), [ADR 0033](../../../docs/adr/0033-ereignisse-gehoeren-ihrer-erweiterung.md), `src/shared/plugins/define.ts`, `src/shared/contract/events/index.ts`, `src/main/page/event-sink.ts`.

## Entscheidungen

Vorschlag, bei der Triage zu bestätigen. Das Feld gehört in den einen Beschreiber aus erweiterungen/25; `manifestToPlugin` übernimmt `events` aus dem Manifest, sodass Kern und Nutzer dieselbe Form haben.

- Name einer Kern-Erweiterung: `<id>.<was-geschah>`. Der erste Teil muss die `id` der Erweiterung sein; das prüft `definePlugin` oder ein Lint-Test. Kern-Bereiche (`session`, `ticket` …) sind als `id` reserviert.
- Der Sink nimmt ein Ereignis einer Kern-Erweiterung nur aus deren Haupt-Teil an (Absender wie bei `ext.<id>.*`, erweiterungen/16). Die Ereignisse des Kerns sendet keine Erweiterung.
- Die Typen bleiben statisch: `CoreEventName` und `PayloadOf` umfassen alle Ereignisse des Kerns und der Kern-Erweiterungen, gleich ob eine Erweiterung gerade läuft.
- `ORIGINS` bekommt eine Spalte für die Erweiterung (`core` für den Kern).

## Abnahmekriterien

- [ ] `definePlugin` nimmt `events`; ein Name, dessen erster Teil nicht die `id` ist, scheitert beim Typcheck oder im Lint-Test.
  - Prüfung: standard · Typfehler bzw. roter Lint-Test für `inbox` mit `canvas.x` · manual
- [ ] `events` ist Pflicht für jede Kern-Erweiterung (auch leer); ein Lint-Test prüft jeden Eintrag von `corePlugins`.
  - Prüfung: standard · Lint-Test scheitert für eine Probe ohne `events` · manual
- [ ] Katalog, Manifest des Vertrags und `readJournal` kennen die Ereignisse aus `corePlugins`, ohne zweite Liste.
  - Prüfung: standard · ein Probe-Ereignis einer Kern-Erweiterung steht im Manifest und wird aus dem Journal gelesen · manual
- [ ] Eine abgeschaltete Kern-Erweiterung meldet nichts. `events.subscribe` auf eines ihrer Ereignisse liefert einen Grund aus einer geschlossenen Menge statt eines stillen Abos. `events.since` überspringt ihre alten Zeilen ohne `expired`.
  - Prüfung: review · Unit-Tests für Senden, Abo und Nachlesen bei abgeschalteter Erweiterung · manual
- [ ] Der Sink verweigert ein Ereignis einer Kern-Erweiterung, das nicht aus ihrem Haupt-Teil kommt.
  - Prüfung: standard · Unit-Test `not-own` · manual
- [ ] `ORIGINS`, `docs/ereignisse.md`, `docs/breaking-changes.md`, das Typenpaket und `GLOSSARY.md` (**Ereignis**) sind nachgezogen.
  - Prüfung: standard · Lint- und Doku-Tests grün, Glossar nennt Ereignisse von Kern-Erweiterungen · manual

## Comments

2026-12-19 (Orchestrator): Nutzerentscheidung vor implement-feature: Vorschläge in den Entscheidungen abgenommen, Status ready-for-agent; Blocker aus der parallelen Erweiterungs-Architektur gelockert (Bau auf main). Gebaut auf dem heutigen `definePlugin`; erweiterungen/25 übernimmt das Feld `events`, wenn es die Beschreiber zusammenführt.
