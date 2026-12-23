# 132: Benannte Git-Lesefunktionen in der API v1

**What to build:** Erweiterungen lesen über `api.git` den Zustand, den die Ereignisse nur melden: Branch, HEAD, Zustand der Arbeitskopie und Stand zum Upstream je Arbeitskopie. Das sind benannte Funktionen mit Ergebnissen statt Ausnahmen, kein rohes Git (Q21).

**Type:** task

**Blocked by:** 130

**Status:** ready-for-agent

Plan: [Ereignisse je Erweiterung, Workflows und Git](../specs/ereignisse-workflows-git.md) (E3), erweiterungen Q21, erweiterungen/38 (Glieder in die API heben), `src/shared/extension-api/api.ts`.

## Abnahmekriterien

- [ ] `api.git.state(environment, checkout?)` liefert `{ branch, head, status, upstream }` mit denselben Wörtern und Schemas wie die Ereignisse aus 131, oder einen Grund aus einer geschlossenen Menge (`no-git`, `not-a-repository`, `unknown-environment`).
  - Prüfung: standard · Unit-Test mit Fake-Port und Nutzer-Probe aus `fixtures/erweiterungen/` · manual
- [ ] Die Funktion gilt gleich für Kern- und Nutzer-Erweiterungen, auch über den Erweiterungs-Host, mit Schema an der Prozessgrenze.
  - Prüfung: review · Rundlauf-Test über MessagePort · manual
- [ ] Die API kennt kein Schreiben und keinen freien Git-Befehl; `docs/erweiterungs-api.md` und `docs/breaking-changes.md` nennen die Funktion; das Typenpaket ist neu geschrieben.
  - Prüfung: standard · Typenpaket-Test grün; Doku-Abschnitt vorhanden · manual

## Comments

2026-12-19 (Orchestrator): Nutzerentscheidung vor implement-feature: Vorschläge in den Entscheidungen abgenommen, Status ready-for-agent; Blocker aus der parallelen Erweiterungs-Architektur gelockert (Bau auf main).
