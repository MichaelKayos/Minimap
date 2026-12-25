---
stage: verify
---

# 07: CI, Policies und Status eines Azure-PRs

**What to build:** Checks eines Azure-PRs stehen an derselben Stelle und in derselben Form wie die von GitHub und zählen für die Freigabe.

**Type:** task

**Blocked by:** 06

**Status:** ready-for-agent

Plan: [Azure DevOps lesen](../specs/azure-devops-lesen.md) · Entscheidungen 9, 26 · [ADR 0058](../../../docs/adr/0058-pull-requests-ueber-eine-plattform.md)

**Anforderungen:** A6, A10, A12

## Abnahmekriterien

- [x] Policies, Läufe und externe Status stehen mit Name und Zustand als Wort da; Pflicht ist benannt. GitHub-Checks nutzen dieselbe Darstellung.
  - Prüfung: standard · Fixture je Zustand, beide Plattformen · manual
  - Beleg: test · PrBothPlatforms.test.ts und pr-remote.test.ts; Bilder assets/07-checks-*.png · 04f8ba59d
- [x] Bestanden gilt nur mit mindestens einem Check und wenn alle bestanden sind; eine fehlende oder unlesbare Antwort ist „unbekannt“.
  - Prüfung: critical · Unvollständige Antwort ist nie „bestanden“ · manual
  - Beleg: test · pull-request-checks.test.ts: jede fehlende oder abgeschnittene Antwort; pr-checks.test.ts · 04f8ba59d
- [x] Ohne Checks steht das da, und Freigabe und Merge bleiben gesperrt wie bei GitHub.
  - Prüfung: critical · Test beider Plattformen · manual
  - Beleg: test · PrBothPlatforms.test.ts für die Oberfläche beider Plattformen, platform-details.test.ts für den Dienst; Mergen von Azure-PRs lehnt Minimap bis Ticket 11 ganz ab · 04f8ba59d
- [x] Das Git-Kontrollzentrum zählt einen Azure-PR ohne geladenen CI-Stand als unbekannt, nicht als grün oder rot.
  - Prüfung: standard · Test der Zähler · manual
  - Beleg: test · center-health.node.test.ts: Azure-PR ohne CI-Stand zählt als unbekannt · 04f8ba59d
- [x] Je Pipeline zählt nur der neueste Lauf zum aktuellen Merge-Commit; gibt es nur ältere, steht „veraltet“ da und gilt nicht als bestanden.
  - Prüfung: critical · Fixture mit zweitem Push, Wiederholung und nur altem Lauf · manual
  - Beleg: test · pull-request-checks.test.ts: neuester Lauf zum Merge-Commit, nur alter Lauf, Wiederholung · 04f8ba59d
- [x] Jeder Zustand von Policy, Lauf und Status folgt der Tabelle im Plan; Policy und Lauf desselben Builds erscheinen einmal.
  - Prüfung: critical · Fixture je Zeile · manual
  - Beleg: test · pull-request-checks.test.ts: ein Fall je Zeile der Tabelle; Policy und Lauf desselben Builds einmal · 04f8ba59d

## Comments

2026-12-24 · Neu gefasst nach den Entscheidungen 26 bis 30.

2026-12-24 · Vom Nutzer zum Bau freigegeben, in der Reihenfolge 09, 12, 06, 07.

2026-12-24 · Gebaut in ce8983b06 und d4b69cc83, nachgebessert in e128b9158 nach zwei unabhängigen Reviews (kein P0).

Nicht geprüft: Policies, Läufe und Status des echten Dienstes (Ticket 08). Ab 1.000 Läufen eines PRs gelten seine Checks als unbekannt.

Entwurf grün auf 04f8ba59d (Lauf 51572306432).

Lokal auf ausgelastetem Rechner: `quality:change` grün. `check:fast` mit 15 gescheiterten Dateien, fast alle an Zeitlimits; jede bestand in einer Wiederholung, drei davon (`EnvironmentView.keys`, `EnvironmentView.ribbon`, `plugin-area`) erst mit längerer Frist, dort auf dem Stand von main ähnlich langsam. E2E der betroffenen Dateien lokal unter Windows: 241 bestanden, 10 gescheitert. Vier davon bestanden in der Wiederholung, fünf brauchen die Zwischenablage, die am gesperrten Rechner fehlt. `autopilot-fortsetzen` scheiterte an einem Wettlauf im Test, nicht an diesem Ticket: Er schrieb den Lauf, während die alte App noch lief. Behoben in 202ddf29c, danach dreimal bestanden. In der CI bestand die Fake-Stufe auf 04f8ba59d ganz unter Linux, Windows und macOS (Lauf 51632558750). Rot ist dort der Rauchtest im Browser: Er scheitert auch auf main (neun Fälle auf 8d62947d9 nachgestellt, die übrigen als Nachtlauf-Issues offen), weil den Beispieldaten die Kontenliste fehlt. Zwei weitere macOS-Jobs brachen ab, weil kein Runner frei war.

2026-12-24 · Nachtrag: Am Testprojekt gelesen: Lauf auf dem Merge-Commit und externer Status. Eine nachträglich angelegte Pflicht-Policy nannte der Dienst nicht (siehe 11).
