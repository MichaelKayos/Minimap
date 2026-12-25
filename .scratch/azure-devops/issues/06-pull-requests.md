---
stage: verify
---

# 06: Azure-PRs in Übersicht und Details lesen

**What to build:** Pull Requests des Repositorys aus `origin` stehen in der bestehenden Übersicht und öffnen dieselben sechs Reiter wie GitHub-PRs.

**Type:** task

**Blocked by:** 12

**Status:** ready-for-agent

Plan: [Azure DevOps lesen](../specs/azure-devops-lesen.md) · Entscheidungen 8, 15, 16, 26, 29 · [ADR 0058](../../../docs/adr/0058-pull-requests-ueber-eine-plattform.md)

**Anforderungen:** A5, A8, A10, A12

## Abnahmekriterien

- [x] Offene PRs und die letzten 200 abgeschlossenen des Repositorys aus `origin` stehen mit `!Nummer`, Zustand und Kennung in der Übersicht; PRs anderer Repositories nicht.
  - Prüfung: standard · Fixture mit zwei Repositories · manual
  - Beleg: test · pull-requests.test.ts (azure-devops): zwei Repositories, die letzten 200 abgeschlossenen · 04f8ba59d
- [x] Ohne bestätigte Verbindung, bei fremdem Projekt in `origin` oder abgeschalteter Erweiterung geht kein Aufruf an den Dienst; der Grund steht als Wort da.
  - Prüfung: critical · Kein az-Aufruf je Fall · manual
  - Beleg: test · pull-requests.test.ts, source-platform.test.ts: kein Aufruf je Fall, Grund genannt · 04f8ba59d
- [x] Ein Azure-PR zeigt dieselben sechs Reiter, Filter und lokalen Aktionen (Stern, Rang, Stufe, Arbeitsstand, Befunde) wie ein GitHub-PR im selben Zustand.
  - Prüfung: critical · Ein Test prüft beide Plattformen mit denselben Erwartungen · manual
  - Beleg: test · PrBothPlatforms.test.ts: sechs Reiter, Stern, Rang, Stufe, Arbeitsstand, Befund und Freigabe mit denselben Erwartungen für beide · 04f8ba59d
- [x] „Meine“ und die Suche finden Azure-PRs nach Konto, Autor, Nummer und Repository.
  - Prüfung: standard · Test je Filter · manual
  - Beleg: test · PrBothPlatforms.test.ts: „Meine“ nach Name und Konto, Suche nach Autor, Nummer und Repository · 04f8ba59d
- [x] Die Details zeigen die volle Beschreibung und die Threads; Meldungen des Systems fehlen darin.
  - Prüfung: standard · Fixture mit Beschreibung über 400 Zeichen · manual
  - Beleg: test · pull-requests.test.ts (azure-cli): Threads ohne Meldungen des Systems; PrBothPlatforms.test.ts: volle Beschreibung · 04f8ba59d
- [x] Der lokale Vergleich erscheint, ohne auf Azure DevOps zu warten.
  - Prüfung: standard · Test mit verzögerter Antwort · manual
  - Beleg: test · PrBothPlatforms.test.ts: der lokale Vergleich steht da, bevor die Plattform antwortet, und bleibt nach dem Abbrechen · 04f8ba59d
- [x] Scheitert ein Abruf, bleibt der letzte Stand mit Uhrzeit stehen und der Grund daneben.
  - Prüfung: standard · Test je Grund · manual
  - Beleg: test · PrBothPlatforms.test.ts und pull-requests.test.ts: letzter Stand mit Uhrzeit, Grund daneben · 04f8ba59d
- [x] Ein Agenten-Review ohne Arbeitskopie lässt sich wie bei GitHub vorbereiten.
  - Prüfung: standard · Test mit Azure-PR · manual
  - Beleg: test · PrBothPlatforms.test.ts: Auftrag für ein Agenten-Review ohne Arbeitskopie · 04f8ba59d
- [x] Das GitHub-Kontrollzentrum zeigt und zählt keine Azure-PRs.
  - Prüfung: standard · Zähler bleiben gleich · manual
  - Beleg: test · GitHubControlCenter.test.ts: Azure-PRs fehlen in Liste und Zählern · 04f8ba59d
- [x] Texte aus Azure DevOps erscheinen als Text oder gefiltertes Markdown, nie als HTML.
  - Prüfung: critical · Bösartige Beispiele bleiben Text · manual
  - Beleg: test · PrBothPlatforms.test.ts: fremdes HTML bleibt Text · 04f8ba59d
- [x] Fehlen Commits lokal, steht „Diff nicht verfügbar“ mit „Commits holen“ da; ohne Diff lehnt der Hauptprozess die Freigabe ab (Entscheidung 32).
  - Prüfung: critical · Test direkt am Dienst; kein Branch ändert sich · manual
  - Beleg: test · platform-details.test.ts: Dienst lehnt mit `no-diff` ab; azure-git.test.ts: „Commits holen“ ändert keinen Branch · 04f8ba59d
- [x] Zustand, Labels, angefragte Reviews, Änderungswünsche und Threads folgen der Tabelle „Felder“ im Plan.
  - Prüfung: standard · Fixture je Zeile · manual
  - Beleg: test · pull-requests.test.ts: Zustand, Labels, Stimmen, Threads; source-platform.test.ts: offene Threads erreichen die Liste · 04f8ba59d
- [x] Ein gekoppelter PR, der in der Liste fehlt, wird einzeln nachgelesen.
  - Prüfung: standard · Fixture mit über 200 abgeschlossenen · manual
  - Beleg: test · pull-requests.test.ts: 230 abgeschlossene, der gekoppelte dahinter wird einzeln gelesen · 04f8ba59d
- [x] Weder Datensatz noch Meldung enthält eine Mailadresse.
  - Prüfung: critical · Test mit Mailadresse als Name · manual
  - Beleg: test · pull-requests.test.ts: Mailadresse als Name von Konto, Autor und Kommentar · 04f8ba59d
- [x] Ein ungültiger Name des Repositorys aus `origin` löst keinen Aufruf aus.
  - Prüfung: critical · Fälle mit `@`, `/` und Steuerzeichen · manual
  - Beleg: test · pull-requests.test.ts und azure-cli.test.ts: kein Aufruf bei unzulässigem Namen · 04f8ba59d

## Comments

2026-12-24 · Neu gefasst nach den Entscheidungen 26 bis 30.

2026-12-24 · Vom Nutzer zum Bau freigegeben, in der Reihenfolge 09, 12, 06, 07.

2026-12-24 · Gebaut in 0d1ac2c73, c0c10274c und a06d7717b, nachgebessert in e128b9158 nach zwei unabhängigen Reviews (kein P0).

Nicht geprüft: alles gegen das echte Azure DevOps (Ticket 08), auch ob `az devops invoke` das angemeldete Konto nennt; ohne es bleibt „Meine“ leer. Bekannte Grenzen: „Commits holen“ lässt sich nicht abbrechen und nennt bei jedem Fehler nur „Diff nicht verfügbar“. Speichert eine ältere Fassung von Minimap das Profil, fehlen die Azure-PRs bis zum nächsten Abgleich. Koppeln und Mergen bietet die Oberfläche schon an, der Hauptprozess lehnt es bis Ticket 10 und 11 ab.

Entwurf grün auf 04f8ba59d (Lauf 51572306432).

Lokal auf ausgelastetem Rechner: `quality:change` grün. `check:fast` mit 15 gescheiterten Dateien, fast alle an Zeitlimits; jede bestand in einer Wiederholung, drei davon (`EnvironmentView.keys`, `EnvironmentView.ribbon`, `plugin-area`) erst mit längerer Frist, dort auf dem Stand von main ähnlich langsam. E2E der betroffenen Dateien lokal unter Windows: 241 bestanden, 10 gescheitert. Vier davon bestanden in der Wiederholung, fünf brauchen die Zwischenablage, die am gesperrten Rechner fehlt. `autopilot-fortsetzen` scheiterte an einem Wettlauf im Test, nicht an diesem Ticket: Er schrieb den Lauf, während die alte App noch lief. Behoben in 202ddf29c, danach dreimal bestanden. In der CI bestand die Fake-Stufe auf 04f8ba59d ganz unter Linux, Windows und macOS (Lauf 51632558750). Rot ist dort der Rauchtest im Browser: Er scheitert auch auf main (neun Fälle auf 8d62947d9 nachgestellt, die übrigen als Nachtlauf-Issues offen), weil den Beispieldaten die Kontenliste fehlt. Zwei weitere macOS-Jobs brachen ab, weil kein Runner frei war.

2026-12-24 · Nachtrag: Am echten Dienst lieferte `invoke` das Konto nicht, „Meine“ wäre leer geblieben. Behoben über `az rest` (Entscheidung 34). Liste, Details, Threads und Spitzen liest der Adapter am Testprojekt richtig.
