---
stage: verify
---

# 01: Identität und Verweise je Umgebung

**What to build:** Ein Flow-Schritt bleibt über Umbenennung und Verschieben hinweg identifizierbar. Der Vertrag unterscheidet Objekt, Platzierung, Kopie und Revision.

**Type:** task

**Plan:** [Entscheidungen D2, D4, D11](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Status:** ready-for-agent

## Umsetzungsschnitt

Reine Typen und Valibot-Schemas unter src/shared/studio für Objekt-, Revisions- und Platzierungsverweise. Vorbild ist src/shared/studio/ids.ts. Der Test benennt S um, verschiebt A und löst B nach einem erneuten Laden auf. Keine Umstellung bestehender Dateien.

## Abnahmekriterien

- [x] Zwei Platzierungen verweisen auf S. Eine folgt Revision 8, die andere bleibt bei 7. Eine unabhängige Kopie bekommt eine neue Kennung.
  - Prüfung: standard · A und B zeigen 8 und 7 bei unveränderter Schrittkennung · manual
  - Beleg: test · ecs-identity.test.ts – Verweise A und B nach dem Neuladen auf Revision 8 und 7 aufgelöst. Die Kopie hat eine eigene ID. · 29135ad7a
- [x] Entfernen und Wiederverbinden einer Quelle erhält beide Positionen. Gleichnamige Objekte aus zwei Umgebungen werden nie zusammengelegt.
  - Prüfung: standard · Die zweite Umgebung erhält keine Verknüpfung · manual
  - Beleg: test · ecs-identity.test.ts – Eine fehlende Quelle behält beide Positionen. Fremder Typ und fremde Umgebung verbinden sich nicht. · 29135ad7a
- [x] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Tabellentests zu S, A und B mit zwei Umgebungen und einer fehlenden Revision · manual
  - Beleg: test · ecs-identity.test.ts – 17 Fälle bestanden, einschließlich fehlender Revision. Geprüft wurde die reine Auflösung, ohne Dateimigration. · 29135ad7a

## Comments

21.12.2026 · Übergabe an den Autopilot. Abgrenzung und zwei Fassungen sind prüfbar.

21.12.2026 · Umsetzung in 5d0e1f35b. Die Verweise werden im Speicher aufgelöst. Platzierungen enthalten keine Positionsdaten. Das aufrufende Modul liefert eine eindeutige Quelle je Umgebung, Typ und ID. Keine Änderung der bisherigen Speicherung. Die 17 neuen Tests bestanden einschließlich 8/7 nach Neuladen und der fehlenden Revision. Spezifikations- und Standardreview ohne P0/P1.

Lokaler Schnelllauf gegen b08253b41 mit drei Workern. Typen und oxlint bestanden. Vitest meldete „HookTimeoutError: Hook timed out in 10000ms“ für EnvironmentView.keys.test.ts:30, beforeAll(loadInbox). 1.391 von 1.392 Dateien bestanden. Einzellauf der betroffenen Datei mit einem Worker anschließend 19/19 bestanden. Keine Zeitgrenze geändert. Die abschließende Prüfung am PR steht noch aus.

21.12.2026 · Lokaler Gesamtcheck auf 9567906cf vor der Windows-Korrektur: 21.203 Tests bestanden, 51 übersprungen, ein Fehler in extension-trust.test.ts:150 (EPERM: operation not permitted, symlink). Im unveränderten b08253b41 reproduziert. Die aus main übernommene Testanpassung 8d97b1267 prüft auf Windows einen Verzeichnisverweis und erhält den Datei-Link-Test für die übrigen Systeme.

21.12.2026 · [CI grün für 8d97b1267](https://github.com/MichaelKayos/Minimap/actions/runs/50792199537) einschließlich Linux-E2E, Coverage und fallow. 203 gezielte Tests, Typprüfung und Qualitätsaudit auf 29135ad7a bestanden. Beide E2E-Fälle zum Abschalten von Erweiterungen bestanden auch bei der Wiederholung. Lokaler Gesamtcheck auf 8d97b1267: „npm test: FEHLGESCHLAGEN (Exit-Code 1)“, „HookTimeoutError: Hook timed out in 10000ms“ bei EnvironmentView.keys.test.ts:30, beforeAll(loadInbox). 2.204 von 2.205 Dateien bestanden, 21.217 Tests grün, 71 übersprungen. Nur das Laden der Inbox lief in das Zeitlimit. Unveränderte Datei einzeln mit einem Worker auf demselben Stand: 19/19 bestanden. Keine Zeitgrenze geändert. Der automatische Aufruf von quality entfiel. Im nachgeholten Lauf meldete fallow health zunächst zwei Befunde in SessionOverviewTable.vue wegen der fehlenden Tests. Der Nachlauf mit Coverage bestand ebenfalls 19/19. Die getrennt zusammengeführten Messwerte ergaben bei quality:health null Befunde. Der ursprüngliche Gesamtcheck bleibt als fehlgeschlagen dokumentiert. Die fachlichen Kriterien sind belegt. Die unabhängige Abnahme bleibt offen.
