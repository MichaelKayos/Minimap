---
title: "Early-Access-Release"
description: "Was vor dem ersten öffentlichen Release stehen muss: Release-Stand, Pakete, Abnahme, aktuelle Doku, Sicherheit und ein Weg, Fehler zu melden."
epic: "releasing-and-publishing"
---

# Early-Access-Release

Der Bereich sammelt, was einen gebauten Stand zu einem Release macht, das Fremde installieren, verstehen und bei Problemen melden können. Er baut keine neuen Funktionen. Vieles davon steht schon als Ticket in anderen Bereichen; die Tabelle unten verweist dorthin, statt es zu wiederholen. Neue Tickets hier decken nur, was keinem Bereich gehört: Release-Stand, Veröffentlichung, Doku am Release-Stand, Sicherheitsrichtlinie, Meldeweg und die Probe mit externen Nutzern.

Herkunft: Produktrecherche vom 2026-12-10 („Minimap – Product Research & Competitive Review“, lokal unter `docs/research/`, nicht versioniert), Kapitel 6.1 (R01–R10) und 8 (Go/No-Go). Die Research-IDs stehen bei jedem Punkt.
Umfang und Kriterien als Release: [releases/plan/0.1.0.md](../releases/plan/0.1.0.md).

## Vorschlag der Recherche (nicht entschieden)

- Das erste Release ist ein klar gekennzeichnetes **Early Access / Preview**, kein GA. Der Umfang des aktuellen Branches wird eingefroren; neue Funktionen kommen in Folge-PRs.
- Go erst, wenn kein Freigabekriterium (P0) offen ist. Für bewusst experimentelle Plattformen (Linux) oder ein unsigniertes Paket gilt eine dokumentierte Ausnahme mit Begründung, keine stille Gleichstellung.
- Ein öffentliches Release ist eine eigene Entscheidung, kein Ergebnis des Merges.

## Freigabekriterien und wo sie stehen

| Research-ID | Kriterium | Tickets |
|---|---|---|
| R01 | Release-Stand: SHA, Version, Changelog, Plattformen, bekannte Einschränkungen; beide Workflows am selben SHA grün | [01](issues/01-release-stand-festlegen.md); CI: `testarchitektur/52`, `testing/27`, `infrastructure/12` |
| R02 | Abnahme mit echtem Claude am gebauten Paket: DE-Tastatur, DPI, Zwischenablage, Ziehen, parallele Sessions | `testarchitektur/09`, `testarchitektur/10`, `terminal/12`, `testing/10`, `testarchitektur/16` |
| R03 | Pakete verlässlich beziehbar: Artefakte, SHA256, Installieren und Deinstallieren, Signierstrategie | [02](issues/02-pakete-veroeffentlichen.md); `security/05`, `prozesse-und-zusammenbau/08`, `prozesse-und-zusammenbau/09`, `infrastructure/11` |
| R04 | Erstnutzung auf einem sauberen Rechner; unterstützte Versionen von Claude Code dokumentiert | [03](issues/03-erstnutzung-auf-sauberem-rechner.md); `setup-onboarding/01`, `setup-onboarding/02`, `app-rahmen/32`, `app-rahmen/33` |
| R05 | Einrichtung überschreibt keine vorhandenen Regeln, ist wiederholbar | `setup-onboarding/03`, `setup-onboarding/05` |
| R06 | Kein Verlust von Dateien oder Sessions | u. a. `dateien/24`, `dateien/28`, `dateien/31`, `daten-und-persistenz/09`, `terminal/25`, `terminal/54`, `sessions/46` |
| R07 | Doku zeigt den ausgelieferten Stand | [04](issues/04-doku-am-release-stand.md) |
| R08 | Abhängigkeiten und Angriffsfläche des Desktops geprüft; Sicherheitskontakt | [05](issues/05-sicherheitsrichtlinie-und-pruefung.md); `security/06`, `security/07`, `security/08`, `security/09`, `compliance/01`, `security/10` |
| R09 | Stabil mit 1, 5 und 10 Sessions; Grenzen veröffentlicht | `terminal/17` bis `terminal/21` |
| R10 | Probleme sicher melden: Vorlagen, FAQ, Diagnose-Export mit Vorschau; Tastatur, Kontrast, DPI, Sprache im Smoke-Satz | [06](issues/06-fehler-melden.md), [08](issues/08-feedback-als-github-issue.md); `app-rahmen/53`, `reliability/11`, `app-rahmen/17`, `app-rahmen/19` |
| Usability | Externe Nutzer erledigen die Kernaufgabe | [07](issues/07-probe-mit-externen-nutzern.md) |
| Erstes Release | Altes Profil zieht um, Rückweg ist beschrieben, Pakete sind abgenommen | [09](issues/09-profil-umzug-an-einer-kopie.md), [10](issues/10-rueckweg-und-release-notes.md), [11](issues/11-pakete-abnehmen.md) |
| 0.1.0 | Release 0.1.0 lässt sich vollständig in Minimap verwalten, bauen, prüfen und auf GitHub veröffentlichen | [01](issues/01-release-stand-festlegen.md), [02](issues/02-pakete-veroeffentlichen.md), [10](issues/10-rueckweg-und-release-notes.md), [11](issues/11-pakete-abnehmen.md) |

Für 0.1.0 hat der Nutzer am 30.12.2026 davon abgewichen: ohne macOS, ohne Messung mit zehn Sessions, ohne externe Nutzer; der Diagnose-Export ist jetzt [13](issues/13-diagnose-export.md). Es gilt der [Plan 0.1.0](../releases/plan/0.1.0.md).

## Offene Entscheidungen (Kapitel 14 der Recherche)

1. Preview, stabile lokale Version oder GA? Vorschlag: Early Access.
2. Welche Plattformen bekommen verbindlichen Support? Vorschlag: die vollständig abgenommenen; Linux bleibt experimentell (`infrastructure/07`).
3. Bleibt „Claude-first“ Prinzip? Vorschlag: ja für das erste Release.

## Tickets

[issues/](issues/)
