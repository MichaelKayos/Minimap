# Teststufen: billig im Entwurf, teurer bis zum Merge

Stand 23.12.2026 · Profil: standard · Folgt auf [CI-Tempo](../../infrastructure/specs/ci-tempo.md) und [ADR 0023](../../../docs/adr/0023-e2e-in-pull-requests-nur-unter-linux.md)

## Problem

Ein Entwurf kostet fast so viel wie ein bereiter Pull Request, und schwere Prüfungen laufen lokal ungebremst nebeneinander. Gemessen am 23.12.2026 an den Jobzeiten auf GitHub, je Job auf volle Minuten aufgerundet:

| Was | Wert |
| --- | --- |
| Push auf einen Entwurf (vollständige Läufe) | 89 bis 98 Runner-Minuten, 24 bis 27 Jobs |
| davon Probe „Entfernen“, die nicht zu `CI grün` zählt | 34 bis 42 Minuten |
| Push auf einen bereiten PR | 133 (Lauf 51342206828) und 157 (Lauf 51341968510) Minuten |
| davon Windows und macOS | 41 und 48 Minuten |
| Wartezeit des macOS-Jobs in Lauf 51341968510 | 11 Minuten |
| Jobs zugleich, Spitze am 23.12. | 25 |
| Nächtliche E2E, 17. bis 23.12. | 7 von 7 Läufen rot |
| Offene Issues mit dem Label `nachtlauf` | 23 |

- **Nachtläufe im Arbeitstag:** Geplant sind 00:41, 01:23 und 02:17 UTC. GitHub startete sie zuletzt 5 bis 6 Stunden später; der Flake-Lauf endete gegen 12 Uhr UTC.
- **Kein Tor:** Doku und Workflows nennen `CI grün` Pflichtprüfung. Im Ruleset von `main` steht keine Pflichtprüfung.
- **Lokal:** `check:fast` startet vier Typprüfungen und die Tests zugleich; `vue-tsc` allein braucht gut 4,5 GB. Entwickelt wird auch auf Rechnern mit 8 GB. Auf dem Rechner mit 64 GB arbeiten bis zu sechs Sessions mit eigenem Orchestrator, ohne sich abzustimmen. Unter solcher Last rissen Tests ihre Fristen ([Retro zu PR 278](https://github.com/MichaelKayos/Minimap/pull/332)).
- **`check:push`** (infrastructure/31, PR 332) fängt, woran fünf von acht roten Läufen in PR 278 scheiterten, dauert aber 226 bis 521 s und braucht mehrere Prozesse mit bis zu 6 GB Heap.

## Hypothese

Wir glauben, dass gestufte Suites für Entwickler und Agenten zu weniger Warten und weniger Fehlalarm führen, weil jede Stufe nur prüft, was dort entschieden wird. Widerlegt ist sie, wenn bereite PRs deutlich öfter rot werden als bisher oder Fehler erst nachts auffallen, die ein Entwurf hätte finden müssen.

## Ziel

| Messgröße | Heute | Ziel |
| --- | --- | --- |
| Runner-Minuten je Push, Entwurf | rund 90 | höchstens 40 |
| Runner-Minuten je Push, bereit | 133 bis 157 | rund 65 |
| Runner-Minuten, nur Doku | rund 5 | rund 2 |
| Grüne Nachtläufe in 14 Tagen | 0 von 7 (E2E) | mindestens 12 von 14 |

Die Zielwerte sind geschätzt. Gemessen wird an je drei Pull Requests nach dem Umbau ([79](../issues/79-e2e-kosten-im-entwurf-messen.md)).

## Umfang

Suites in CI und Nachtlauf, Suite für Plattform-Eigenes, Stryker nachts, Warteschlange und leichte Prüfung lokal. Nicht enthalten: Änderungen an der App, neue E2E-Journeys, eigene Runner.

## Anforderungen

- **A1** · muss · Ein Push auf einen Entwurf kostet höchstens 40 Runner-Minuten und fährt nur Linux · Quelle: Nutzer, 23.12.2026
- **A2** · muss · Ein bereiter PR durchläuft vor dem Merge alle Unit-Tests mit Coverage, die ganze E2E und das Paket unter Linux · Quelle: Nutzer
- **A3** · muss · Ein PR nur mit Doku startet keine Typprüfung, keinen Bau und keine E2E; Fehler in Format, Verweisen, ADR-Nummern und PR-Akten fallen trotzdem auf · Quelle: Nutzer
- **A4** · muss · Eine eigene Suite enthält nur Tests, deren Ergebnis vom Betriebssystem abhängt, und eine Regel hält sie vollständig · Quelle: Nutzer
- **A5** · muss · E2E unter Windows und macOS sowie Stryker laufen nachts, nicht im normalen PR · Quelle: Nutzer
- **A6** · muss · Das Ergebnis eines Entwurfs zählt nie als Freigabe zum Merge · Quelle: Bestandsaufnahme
- **A7** · muss · Schwere lokale Prüfungen aller Sessions eines Rechners teilen sich ein Budget nach freiem Speicher; auf 8 GB läuft die lokale Schleife ohne Speicherabbruch · Quelle: Nutzer
- **A8** · muss · Billige Prüfungen bleiben Teil jeder Arbeit: beim Arbeiten und vor jedem Push · Quelle: Nutzer
- **A9** · muss · Ein roter Nachtlauf ist die Ausnahme und führt zu Arbeit, die jemand sieht · Quelle: Bestandsaufnahme
- **A10** · soll · Der Nachtlauf belegt tagsüber keine Runner · Quelle: Bestandsaufnahme

## Entwurf

| Suite | Auslöser | Inhalt | Tor |
| --- | --- | --- | --- |
| Lokal | beim Arbeiten | `check:fast` über die Warteschlange | – |
| Vor dem Push | jeder Push | Format, oxlint, ESLint für Geändertes, vier Regeltests; `--voll` ergänzt Typen, `quality:static`, Build und Budget | – |
| Doku | PR nur mit Doku | Format, ADR-Nummern, Tests, die Doku oder Akten lesen | `Entwurf grün` oder `CI grün` |
| Entwurf | Push auf einen Entwurf | erstes Tor (statisch, samt ESLint für Geändertes), Build mit Budget und PTY, betroffene Unit-Tests, betroffene E2E in höchstens zwei Teilen | `Entwurf grün` |
| Bereit | `ready_for_review` und jeder Push danach | erstes Tor, ESLint ganz, Unit-Tests mit Coverage, fallow, Build, ganze E2E, weitere Stufen, Paket; alles unter Linux | `CI grün` |
| Plattform | nachts; im bereiten PR nur bei passenden Pfaden; vor einem Release | nur Plattform-Tests, PTY, Paket und sein Start, je unter Windows und macOS | berät |
| Nacht | einmal je Nacht, wenn sich `main` geändert hat | Plattform, E2E auf drei Systemen, Rauchtest im Browser, Probe „Entfernen“, Node 26, Stryker | meldet |
| Woche | einmal je Woche | Flake-Lauf, volle Unit-Tests unter Windows und macOS | meldet |

```mermaid
flowchart LR
  A[Lokal] --> B[Vor dem Push]
  B --> C[Entwurf]
  C --> D[Bereit]
  D --> E[main]
  E --> F[Nacht]
  F --> G[Woche]
```

- **Ein Tor, zwei Namen:** Derselbe Sammeljob heißt im Entwurf `Entwurf grün` und sonst `CI grün`. Zwei Jobs, von denen einer übersprungen wird, reichen nicht: GitHub wertet eine übersprungene Pflichtprüfung als bestanden.
- **Pfade, die Windows und macOS im bereiten PR auslösen:** `package.json`, `package-lock.json`, `.nvmrc`, `electron-builder.yml`, `native/`, `scripts/package/`, die Adapter `node-pty` und `platform` unter `src/main/adapters/`, die Tests der Plattform-Suite. Das Label `alle-systeme` bleibt für alles andere. Die Liste steht einmal in `scripts/lib/ci-umfang.mjs`.
- **Plattform-Suite:** Endung `*.platform.test.ts`, eigenes Vitest-Projekt; `*.pty.test.ts` bleibt daneben. Unter Linux laufen die Dateien in der normalen Suite mit.
- **Warteschlange:** Ein Modul in `scripts/lib/` vergibt Anteile am Speicher über Sperrdateien im Benutzerordner, ohne Hintergrundprozess. Jeder schwere Befehl nennt seinen Bedarf. Ein Prozess, der nicht mehr lebt, gibt seinen Anteil frei. Wer wartet, sagt es, und nennt, worauf.
- **Kleiner Rechner** (höchstens 12 GB Speicher): Schritte nacheinander, ein Vitest-Worker, `vue-tsc` ausgelassen und als „übersprungen, prüft die CI“ gemeldet.
- **Stryker:** nur Linux, Zeitgrenze, Stand der Läufe bleibt zwischen den Nächten erhalten. Reihenfolge: zuletzt geänderte Dateien in `src/shared` und `src/main/ports`, dann der Rest. Keine Schwelle.

## Entscheidungen

Vom Nutzer am 23.12.2026 bestätigt (7 bis 10 nach dem ersten Entwurf des Plans):

1. Ein bereiter PR fährt Windows und macOS nur bei Änderungen an Abhängigkeiten, Paketbau, nativem Code oder Terminal, und dann nur die Plattform-Suite · Grund: Ein kaputtes Paket fiele sonst erst nachts auf · betrifft A2, A4
2. Die vollen Unit-Tests unter Windows und macOS laufen wöchentlich und vor Releases · Grund: Die Plattform-Suite deckt das Eigene ab. Preis: Ein Fehler in einem unmarkierten Test fällt bis zu eine Woche später auf · betrifft A4
3. Der Flake-Lauf läuft wöchentlich · Grund: 3 bis 4 Stunden je Nacht. Eingriffe des E2E-Gerüsts meldet die nächtliche E2E weiter (testarchitektur/96) · betrifft A9, A10
4. `CI grün` wird Pflichtprüfung im Ruleset von `main`, sobald der wackelnde Test behoben ist; einstellen muss es der Eigentümer des Repositorys · betrifft A6
5. `check:push` ist in der Vorgabe leicht, die volle Prüfung läuft nur mit genug Speicher · Grund: Das erste Tor der CI wiederholt sie nach etwa drei Minuten · betrifft A7, A8
6. PR 332 wird zuerst gemergt; dieser Umbau setzt darauf auf · Grund: beide ändern dieselben Workflows und Regeln
7. Die Probe „Entfernen“ läuft nachts und im bereiten PR nur, wenn sich die Liste der Kern-Erweiterungen, ihre Dateiliste oder das Skript ändert. Preis: Ein PR in `src/` kann sie brechen, ohne es zu merken · betrifft A1, A2
8. Ein Push auf `main` fährt die Linux-Prüfungen ohne Probe und ohne Node 26; beide laufen nachts · betrifft A10
9. Coverage und CRAP misst die CI erst im bereiten PR; im Entwurf bleibt `quality:change` lokal vor der Prüfspalte · betrifft A1, A2
10. Kriterien eines Tickets darf ein grüner Entwurf belegen, den Merge nur `CI grün` · betrifft A6

## Reihenfolge

| Ticket | Inhalt | Wartet auf |
| --- | --- | --- |
| [97](../issues/97-uebergabe-test-wackelt.md) | Wackelnder Test der Übergabe | – |
| [98](../issues/98-nachtlauf-gruen-bekommen.md) | Nachtlauf grün bekommen | – |
| [99](../issues/99-suite-entwurf.md) | Suite Entwurf und zwei Tore | PR 332 |
| [100](../issues/100-suite-doku.md) | Suite Doku | 99 |
| [101](../issues/101-warteschlange-je-rechner.md) | Warteschlange je Rechner | PR 332 |
| [102](../issues/102-check-push-leicht.md) | Leichte Prüfung vor dem Push | 101 |
| [103](../issues/103-plattform-suite.md) | Plattform-Suite | – |
| [104](../issues/104-suite-bereit.md) | Suite Bereit, nur Linux | 99, 103 |
| [105](../issues/105-nacht-und-woche.md) | Ein Nachtlauf, ein Wochenlauf | 98, 103 |
| [106](../issues/106-stryker-nachts.md) | Stryker nachts | 105 |
| [107](../issues/107-pflichtpruefung.md) | `CI grün` als Pflichtprüfung | 97, 99 |

99, 100, 104 und 105 ändern dieselben Workflows und werden nacheinander gebaut.

## Gates

| Gate | Datum | Urteil | Wer | Beleg |
| --- | --- | --- | --- | --- |
| G3 | 2026-12-23 | erfüllt | Luis85 | Entscheidungen 1 bis 10 im Gespräch bestätigt; keine unabhängige Prüfung mit `review-plan` |
