---
stage: verify
---

# 02: Komponenten und Systeme registrieren

**What to build:** Ein gemeinsames Register nimmt versionierte Definitionen aus Kern, Studio und Nutzererweiterungen auf. Jede Definition nennt Eigentümer, Schema, Ein- und Ausgänge sowie benötigte Fähigkeiten.

**Type:** task

**Plan:** [Entscheidungen D3, D6, D10](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 01

**Status:** ready-for-agent

## Umsetzungsschnitt

Unter src/shared/studio Kennungen aus Anbieter und lokalem Namen, Schemaversion und Eigentümer prüfen. Registeränderungen vor dem Einsetzen komplett validieren. Die Tests verwenden zwei statische Anbieter. Die echte Host-Anbindung gehört zu 34.

## Abnahmekriterien

- [x] Zwei Anbieter verwenden denselben Kurznamen in getrennten Namensräumen. Eine doppelte vollständige Kennung wird mit festem Grund abgewiesen.
  - Prüfung: critical · Beide Anbieter sind getrennt auffindbar · manual
  - Beleg: test · ecs-registry.test.ts – Zwei Anbieter mit demselben lokalen Namen bleiben getrennt. Eine Kollision am Ende der Charge ändert den Bestand nicht. · 29135ad7a
- [x] Ungültige Schemata und unbekannte Hauptversionen bleiben inaktiv. Unbekannte Nutzdaten überstehen den nächsten Speichervorgang bytegetreu.
  - Prüfung: critical · Unbekannte Felder bleiben nach erneutem Lesen identisch · manual
  - Beleg: test · ecs-registry.test.ts – Bei unbekannter Hauptversion und ungültiger Nutzlast blieb der Eingabetext einschließlich Leerraum, Escapes und Exponenten unverändert. · 29135ad7a
- [x] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Vertragstest mit Kernanbieter, Erweiterung, Namenskollision und Versionssprung · manual
  - Beleg: test · ecs-registry.test.ts – 19 Fälle bestanden. Die Prüfung umfasst das Lesen und die unveränderte Weitergabe, keine Schreiboperation. · 29135ad7a

## Comments

21.12.2026 · Register und Vertragstests in 7c62a6bbd. Alle 19 Fälle und die gezielte Qualitätsprüfung bestanden. Unbekannte Nutzdaten werden als unveränderter Originaltext zurückgegeben. Die Prüfung umfasst keine Dateischreiboperation und keine Aktivierung einer fremden Erweiterung.

21.12.2026 · Manuell begonnene Folgearbeit auf 9567906cf in #292. Die Identitätsregeln aus 01 liegen auf diesem Stand vor. Die separate Abnahme von 01 bleibt bestehen.

21.12.2026 · Übergabe an den Autopilot. Vertrag und negative Fälle mit zwei Anbietern.

21.12.2026 · [CI grün für 8d97b1267](https://github.com/MichaelKayos/Minimap/actions/runs/50792199537) einschließlich Linux-E2E, Coverage und fallow. 203 gezielte Tests, Typprüfung und Qualitätsaudit auf 29135ad7a bestanden. Beide E2E-Fälle zum Abschalten von Erweiterungen bestanden auch bei der Wiederholung. Lokaler Gesamtcheck auf 8d97b1267: „npm test: FEHLGESCHLAGEN (Exit-Code 1)“, „HookTimeoutError: Hook timed out in 10000ms“ bei EnvironmentView.keys.test.ts:30, beforeAll(loadInbox). 2.204 von 2.205 Dateien bestanden, 21.217 Tests grün, 71 übersprungen. Nur das Laden der Inbox lief in das Zeitlimit. Unveränderte Datei einzeln mit einem Worker auf demselben Stand: 19/19 bestanden. Keine Zeitgrenze geändert. Der automatische Aufruf von quality entfiel. Im nachgeholten Lauf meldete fallow health zunächst zwei Befunde in SessionOverviewTable.vue wegen der fehlenden Tests. Der Nachlauf mit Coverage bestand ebenfalls 19/19. Die getrennt zusammengeführten Messwerte ergaben bei quality:health null Befunde. Der ursprüngliche Gesamtcheck bleibt als fehlgeschlagen dokumentiert. Die fachlichen Kriterien sind belegt. Die unabhängige Abnahme bleibt offen.
