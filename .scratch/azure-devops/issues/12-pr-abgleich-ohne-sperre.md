---
stage: verify
---

# 12: PRs abgleichen, ohne zu sperren, und die Plattform nennen

**What to build:** Abgleich und Details lassen sich abbrechen und sperren nichts; jeder PR nennt seine Plattform. Gilt schon für GitHub.

**Type:** task

**Blocked by:** 09

**Status:** ready-for-agent

Plan: [Azure DevOps lesen](../specs/azure-devops-lesen.md) · Entscheidungen 26 · [ADR 0058](../../../docs/adr/0058-pull-requests-ueber-eine-plattform.md)

**Anforderungen:** A8, A10, A12

## Abnahmekriterien

- [x] Während eines Abgleichs oder Abrufs lässt sich jeder andere PR ändern, und während eines schreibenden Vorgangs bleibt die Liste lesbar.
  - Prüfung: standard · Test mit verzögerter Antwort · manual
  - Beleg: test · sync.test.ts: Stern während des Abgleichs, Liste und Details während des Veröffentlichens lesbar · 04f8ba59d
- [x] Abgleich und Details lassen sich abbrechen; ein Wechsel des PRs bricht den Abruf ab, und `gh` endet.
  - Prüfung: standard · Test mit verzögerter Antwort · manual
  - Beleg: test · sync.test.ts und reads-Tests: Abbruch von Abgleich und Details; command.test.ts: `gh` endet mit dem Signal · 04f8ba59d
- [x] Hat sich der Stand während eines Abgleichs geändert, überschreibt dessen Ergebnis ihn nicht.
  - Prüfung: critical · Test: Veröffentlichen während des Abgleichs · manual
  - Beleg: test · sync.test.ts: Veröffentlichen während des Abgleichs, auch mit unbekanntem Ausgang; Abbruch beim Warten auf die Sperre · 04f8ba59d
- [x] Jeder veröffentlichte oder gekoppelte PR nennt seine Plattform als Wort, auf Deutsch und Englisch.
  - Prüfung: review · Liste und Details bei 1280 und 1030 px · manual
  - Beleg: screenshot · Liste und Details bei 1280 und 1030 px, Deutsch und Englisch (assets/12-*.png), aus dem Clickdummy der gebauten Seite · 04f8ba59d

## Comments

2026-12-24 · Aus Ticket 09 herausgelöst, nach dem dritten Review.

2026-12-24 · Vom Nutzer zum Bau freigegeben, in der Reihenfolge 09, 12, 06, 07.

2026-12-24 · Gebaut in d1b70076e, 6b07dc2d3 und 5e9189df9, nachgebessert in e128b9158.

Entwurf grün auf 04f8ba59d (Lauf 51572306432).

Lokal auf ausgelastetem Rechner: `quality:change` grün. `check:fast` mit 15 gescheiterten Dateien, fast alle an Zeitlimits; jede bestand in einer Wiederholung, drei davon (`EnvironmentView.keys`, `EnvironmentView.ribbon`, `plugin-area`) erst mit längerer Frist, dort auf dem Stand von main ähnlich langsam. E2E der betroffenen Dateien lokal unter Windows: 241 bestanden, 10 gescheitert. Vier davon bestanden in der Wiederholung, fünf brauchen die Zwischenablage, die am gesperrten Rechner fehlt. `autopilot-fortsetzen` scheiterte an einem Wettlauf im Test, nicht an diesem Ticket: Er schrieb den Lauf, während die alte App noch lief. Behoben in 202ddf29c, danach dreimal bestanden. In der CI bestand die Fake-Stufe auf 04f8ba59d ganz unter Linux, Windows und macOS (Lauf 51632558750). Rot ist dort der Rauchtest im Browser: Er scheitert auch auf main (neun Fälle auf 8d62947d9 nachgestellt, die übrigen als Nachtlauf-Issues offen), weil den Beispieldaten die Kontenliste fehlt. Zwei weitere macOS-Jobs brachen ab, weil kein Runner frei war.
