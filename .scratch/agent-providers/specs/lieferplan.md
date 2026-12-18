# Lieferplan

Stand 12. Dezember 2026. Beschlossene Arbeit, keine Fertigmeldung. Ausgangspunkt ist `feature/native-agent-sessions` bei `92ec2dfb`. Native Agent Sessions behält Chat, App Server, Paketnachweis und seine laufenden Tickets. Agent Providers führt die gemeinsamen Verträge, die Einbindung, die Speichermigration und das direkte Terminal. Änderungen am gemeinsamen Dialog und an der Speicherung vorab mit den jeweiligen nativen Tickets abgleichen.

## Liefergrenzen

**Q112 · Vier Schritte** — Zuerst gemeinsame Grundlage und Claude-Kompatibilität, dann Codex-Terminal im Alltag, danach erweiterte Verwaltung und weitere Anbieter, schließlich Zusammenarbeit. Die Abnahmetickets markieren die Liefergrenzen. Unabhängige Forschung darf vorgezogen werden.

**Q113 · Vorschau** — Experimentelle Einstellung für das direkte Terminal erst nach sicherem Start, Prozesskontrolle, Beenden und Wiederanbinden. Einschränkungen anzeigen und ungeprüfte Funktionen deaktivieren.

**Q114 · Bestandsschutz** — Jeder Zwischenstand erhält Claude, Rechte, Vorlagen, bestehende Verweise, Layouts und laufende Arbeit auch ohne installiertes Codex.

**Q115 · Bereich** — Agent Providers bündelt die gemeinsame Arbeit. Die bisherigen Bereiche verantworten ihre eigenen Implementierungen. Abhängigkeiten über Bereich und Ticket benennen.

**Q116 · Prototyp** — Den [Clickdummy](../prototype/plan.md) vor den jeweiligen UI-Änderungen zeigen, auswerten und die betreffenden Tickets danach konkretisieren.

## Dokumentation und Abschluss

**Q132 · Architektur** — [ADR 0020](../../../docs/adr/0020-agent-provider.md), Glossar, Architekturhinweis und Entwicklerrezept zusammen pflegen.

**Q133 · Positionierung** — Minimap bleibt Minimap. Der quelloffene Desktop-Arbeitsbereich für Coding-Agenten verbindet Projekte, Agenten, Prüfung und Koordination. Öffentliche Texte folgen erst den freigegebenen Fähigkeiten.

**Q134 · Abschluss** — Neun Runden sind bestätigt. Offene Nachweise werden als Forschung und Paketprüfung geführt. Die Umsetzung beginnt mit der gesonderten Übergabe.

## Übernahme der Vorentwürfe

Die unveröffentlichten Entwürfe im Bereich Sessions gehen ohne doppelte Karten in diesen Plan über. Die spätere Entscheidung Q38 ersetzt automatisches Merken als Vorgabe. Q3 erlaubt den kontrollierten Wechsel nach Nachweis.

| Entwurf in Sessions | Tickets in Agent Providers |
| --- | --- |
| 63 | 03 und 04 |
| 64 | 06 und 07 |
| 65 | 09 und 10 |
| 66 | 16 und 18 |
| 67 | 20 und 22 |

## Reihenfolge

### Integrationslauf ab 12. Dezember 2026

Nachtrag vom 13. Dezember 2026. [PR 34](https://github.com/MichaelKayos/Minimap/pull/34) mit Stand ca887adc7 ist integriert. Für den geprüften Umfang, Nachläufe und ausstehende Plattformfreigaben gilt die [Übergabe](abnahme-2026-12-13.md).

Der Nutzer hat alle machbaren Wellen und die Rückführung des geprüften Stands nach `codex/agent-providers` freigegeben. Der Arbeitszweig `codex/agent-providers-build` übernimmt die vorhandenen nativen Implementierungen bis d5b9d7dd. Vergleichsbasis nach dem Zusammenführen der Vorarbeiten ist 1264867b. Die nativen Tickets 03, 05, 07, 09 und 12 werden hier auf ihren vorhandenen Code geprüft. Ihr eigener Board-Status bleibt unverändert. Die Paketfreigabe 13 und die Arbeit an 14 und 16 ersetzt das nicht.

| Welle | Tickets | Berührte Stellen und Vorbedingungen |
| --- | --- | --- |
| 1 | 06 | compose, Anbieterregister, IPC-Verträge, vorhandene native Schnittstelle |
| 2 | 07, 08 | Gemeinsame Tests und ESLint, Speicherport und SQLite. Unabhängige Vorarbeiten parallel zu 06, Zusammenführung erst nach 06 |
| 3 | 09, 13 | Migration mit Speicherport, Rechte und Optionsprüfung mit Register |
| 4 | 10, 19 | Reservierungen und native Wiederherstellung, Anbieter-Einstellungen |
| 5 | 11, 12, 23 | Claude-Sessions, nativer Einstieg, Diagnose |
| 6 | 14, 16 | Gemeinsame Listen und Direktstart im PTY |
| 7 | 17, 20 | Nachgewiesene Lesewege, Startdialog mit experimenteller CLI |
| 8 | 18, 21, 22 | Bindungsprüfung, Vorlagen und angezeigte Sessions |

Die Windows-Proben 03 und 04 liefern negative Nachweise. Das erlaubt einen eingeschränkten Direktstart und Tests gegen isolierte Quellen. Ein fremdes Profil automatisch öffnen, einen Thread aus dem letzten Start ableiten oder einen zweiten Schreiber bei unklarem Besitz zulassen ist ausgeschlossen. Die Abnahmen 15 und 24 und die davon abhängigen Folgearbeiten erfordern die jeweiligen positiven Nachweise. Die Umsetzung verwendet die verfügbaren Codex-Agenten. Die in der Claude-Vorlage genannten Modelle sind in dieser Umgebung nicht verfügbar.

01–04 können unabhängig beginnen. Für die spätere Aktivierung einer Plattform zählen die positiven Nachweise der betreffenden Fähigkeit. Ein abgeschlossener Forschungsbericht allein reicht dafür nicht. Negative Befunde in der Matrix halten und den betroffenen Weg sperren. Alle neuen Tickets starten in der Triage.

### 1. Grundlage

| Ticket | Abhängig von |
| --- | --- |
| [01 · Integrationsstand und Messbasis festhalten](../issues/01-basis.md) | – |
| [02 · SQLite im Desktop-Paket qualifizieren](../issues/02-sqlite.md) | – |
| [03 · Identität und Lebensdauer des Codex-Terminals belegen](../issues/03-codex-identitaet.md) | – |
| [04 · Codex-Gespräche ohne Eingriff finden](../issues/04-codex-lesezugriff.md) | – |
| [05 · Gemeinsamen Start und Anbieterwahl erproben](../issues/05-clickdummy.md) | 01 |
| [06 · Anbieterregister und Verträge einführen](../issues/06-register.md) | 01, native-agent-sessions/03 |
| [07 · Konformität und Architektur automatisiert prüfen](../issues/07-konformitaet.md) | 06 |
| [08 · Transaktionalen Session-Speicher bereitstellen](../issues/08-speicherport.md) | 02, 06 |
| [09 · Claude- und native Bestände rücksetzbar übernehmen](../issues/09-migration.md) | 08, native-agent-sessions/05 |
| [10 · Session-Manager und exklusiven Zugriff verbinden](../issues/10-besitz.md) | 07, 09, native-agent-sessions/12 |
| [11 · Claude-Hintergrundweg kapseln](../issues/11-claude.md) | 10 |
| [12 · Nativen Chat über das Register öffnen](../issues/12-nativer-chat.md) | 10, native-agent-sessions/07, native-agent-sessions/09 |
| [13 · Anbieteroptionen und lokale Rechte durchsetzen](../issues/13-richtlinien.md) | 06, 07 |
| [14 · Session-Liste und Ausfälle unabhängig abgleichen](../issues/14-abgleich.md) | 11, 12, 13 |
| [15 · Grundlage im Paket abnehmen](../issues/15-abnahme-basis.md) | 14, native-agent-sessions/13 |

### 2. Codex-Terminal und Alltag

| Ticket | Abhängig von |
| --- | --- |
| [16 · Codex im eigenen PTY starten](../issues/16-direktstart.md) | 03, 10, 13 |
| [17 · Externe Gespräche und Verlauf einbinden](../issues/17-codex-verlauf.md) | 04, 14, 16 |
| [18 · Gesicherte Codex-Bindung und Fortsetzung umsetzen](../issues/18-codex-fortsetzen.md) | 17 |
| [19 · Einrichtung und Anbietereinstellungen integrieren](../issues/19-einstellungen.md) | 05, 13 |
| [20 · Gemeinsamen Startdialog erweitern](../issues/20-startdialog.md) | 16, 19, native-agent-sessions/07 |
| [21 · Schnellstart und portable Vorlagen anschließen](../issues/21-auswahl.md) | 20 |
| [22 · Gemischte Sessions organisieren und beobachten](../issues/22-uebersicht.md) | 17, 20 |
| [23 · Anbieterfehler und Diagnose verständlich machen](../issues/23-diagnose.md) | 19 |
| [24 · Terminal und gemeinsame Bedienung abnehmen](../issues/24-abnahme-terminal.md) | 15, 18, 21, 22, 23 |

### 3. Erweiterte Verwaltung

| Ticket | Abhängig von |
| --- | --- |
| [25 · Speicher, Profile und Übergaben erproben](../issues/25-clickdummy-erweitert.md) | 05 |
| [26 · Mehrere Instanzen und Konten verwalten](../issues/26-profile.md) | 24, 25 |
| [27 · Terminal und Chat kontrolliert wechseln](../issues/27-wechsel.md) | 26 |
| [28 · Titel, Archiv, Verzweigen und Entfernen trennen](../issues/28-organisation.md) | 24 |
| [29 · Verlaufscache, Index und Suche integrieren](../issues/29-cache-suche.md) | 24, 25 |
| [30 · Export, Import und Wiederherstellung anbieten](../issues/30-transport.md) | 29 |
| [31 · Verbrauch und Kontingente an Kosten anbinden](../issues/31-verbrauch.md) | 24 |
| [32 · Dritten Anbieter über ACP qualifizieren](../issues/32-dritter-anbieter.md) | 07, 24, native-agent-sessions/14 |
| [33 · Verwaltung und weitere Adapter abnehmen](../issues/33-abnahme-verwaltung.md) | 27, 28, 30, 31, 32 |

### 4. Zusammenarbeit

| Ticket | Abhängig von |
| --- | --- |
| [34 · Session-Beziehungen und Ticketverweise darstellen](../issues/34-beziehungen.md) | 25, 28, native-agent-sessions/16 |
| [35 · Übergabeinhalt lokal vorbereiten und prüfen](../issues/35-kontext.md) | 34 |
| [36 · Übergabe und Rückgabe über Inbox verbinden](../issues/36-uebergabe.md) | 35 |
| [37 · Worktree und Prüfstand für Übergaben auswählen](../issues/37-pruefstand.md) | 34 |
| [38 · Unabhängige parallele Aufträge starten](../issues/38-parallel.md) | 36, 37 |
| [39 · Ergebnisse vergleichen und zusammenführen](../issues/39-vergleich.md) | 38, 31 |
| [40 · Mehrstufige Vorlagen über bestehende Automation führen](../issues/40-ablauf.md) | 38 |
| [41 · Zusammenarbeit im Paket abnehmen](../issues/41-abnahme-uebergabe.md) | 33, 39, 40 |
