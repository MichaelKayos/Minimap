---
stage: verify
---

# 02: Ideen lesen

**What to build:** Minimap liest Ideen aus `.scratch/ideen/NN-slug.md` (Titel, Beschreibung, Status) und die Zeile `ideas:` in der `spec.md` eines Features, leitet *verfolgt* und *umgesetzt* ab und beschreibt das Format für Menschen und Agenten.

**Type:** task

**Plan:** Entscheidungen 7, 12, 13 und 24 der [Spec](../spec.md); [ADR 0036](../../../docs/adr/0036-ideen-und-pull-requests-in-markdown.md).

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Ein Schema liest eine Idee (`title`, `description`, `**Status:**` mit `offen` oder `verworfen`); Ungültiges fällt auf Vorgaben zurück, eine unlesbare Datei fehlt nur selbst.
  - Prüfung: standard · Fixtures gültig, ohne Frontmatter, unbekannter Status, doppelte Nummer · manual
  - Beleg: test · project-ideas.test.ts prüft fehlenden Kopf, ungültigen Status, doppelte Nummern und unlesbare Dateien. · e7740eee5
- [x] `ideas:` in der `spec.md` wird gelesen wie `epic:`; eine Idee, die es nicht gibt, bleibt am Feature als unbekannt stehen und bricht nichts.
  - Prüfung: standard · Feature mit gültiger, fehlender und doppelter Idee · manual
  - Beleg: test · Das Board erhält gültige und unbekannte Kennungen. ProjectMap.test.ts zeigt ein Feature trotz fehlender erster Referenz. · e7740eee5
- [x] Der Status *verfolgt* (ein Feature nennt sie) und *umgesetzt* (alle ihre Features geschlossen) ist eine reine Funktion in `src/shared/`; *verworfen* gewinnt immer.
  - Prüfung: standard · Tabelle der Fälle in `fixtures/projektkarte/` · manual
  - Beleg: test · Die Tabellenfälle in fixtures/projektkarte/ideas.json prüfen Verfolgung, Abschluss und verworfene Ideen. · e7740eee5
- [x] Das Board übergeht den Ordner `ideen/`: Er erscheint nicht als Feature im Feature Backlog.
  - Prüfung: standard · Board mit `.scratch/ideen/` zeigt kein Feature „ideen“ · manual
  - Beleg: test · Der Leser ignoriert auch eine spec.md und ein issues-Verzeichnis unter ideen als Feature. · e7740eee5
- [x] `docs/agents/issue-tracker.md` beschreibt das Format der Idee und `ideas:` (Begriffe schon in `GLOSSARY.md`); die Vorlage von „Projekt einrichten“ bekommt dieselbe Beschreibung.
  - Prüfung: standard · Text entspricht ADR 0036 · manual
  - Beleg: test · docs/agents/issue-tracker.md und die Projektvorlage beschreiben ideen/NN und die Zuordnung im Feature. · e7740eee5
- [x] Ideen werden über den Wächter des Ordners beobachtet; eine geänderte Idee erzeugt ein Ereignis des Katalogs (ADR 0027), kein eigenes Polling.
  - Prüfung: standard · Änderung von außen erreicht die Oberfläche · manual
  - Beleg: manuell · Im isolierten Testprojekt die Ideendatei geändert. Die Überschrift wechselte ohne Neuladen und die Auswahl blieb erhalten. · e7740eee5

## Comments

21.12.2026 · [CI für e7740eee5 bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50875348521) einschließlich Unit-Tests, Linux-E2E, Coverage und fallow. [Prüfprotokoll](../../studio-ecs/research/blocker-292.md). Im lokalen Gesamtcheck bestanden 23.600 Tests, der Lint-Schritt auf dem Vorabstand meldete „components/no-switch“ und „e2e/named-selectors“. Beide Stellen sind korrigiert, der vollständige Lint-Nachlauf, Build, Budget und das Änderungs-Audit bestanden. Keine persönliche Abnahme vorweggenommen.

- 2026-12-20: Aus dem Grilling (Entscheidungen 7, 12, 13; [ADR 0036](../../../docs/adr/0036-ideen-und-pull-requests-in-markdown.md)).
- 2026-12-20: Übergabe an den Autopilot.
