# Kennzahlen

Ablauf und Produkt getrennt: Ein schneller Ablauf sagt nichts über den Nutzen. Quelle für die meisten Ablaufzahlen ist [`npm run metriken`](../metriken.md); dort stehen Definition und Grenzen.

## Ablauf

| Kennzahl | Bedeutung hier | Quelle | Stand |
| --- | --- | --- | --- |
| Lead Time | Anlage von Idee oder Ticket bis zum Release-Tag mit dem Commit | Git | von Hand |
| Cycle Time | Erster Commit bis Merge | `npm run metriken` | vorhanden |
| Flow Time, Waiting Time | Zeit in Arbeit gegen Zeit im Warten | Stufen-Labels in `npm run metriken` | vorhanden, je Pull Request |
| Flow Efficiency | Arbeitszeit-Anteil | wie oben, Obergrenze | vorhanden |
| Throughput | Gemergte Pull Requests je Woche | `npm run metriken` | vorhanden |
| WIP | Pull Requests in `stage:in-development` und `in-review` | GitHub, `pr-report` | von Hand |
| Rework Rate | Gates mit mehr als einer Zeile; Tickets zurück aus der Prüfspalte | `## Gates`, Git | von Hand |
| Escaped Defects | Bug-Tickets zu einer veröffentlichten Version | Tickets, `monitor-release` | von Hand; `npm run metriken` zählt alle Bugs |
| Requirements Coverage | Anforderungen mit Ticket | `npm run wertstrom:spur` | vorhanden |
| Acceptance Criteria Coverage | Kriterien mit Beleg | `npm run wertstrom:spur` | vorhanden |
| Agent Success Rate | Schritte ohne Wiederholung und Ablehnung | „Kennzahlen“ eines Workflows: Anteil wiederholter Läufe je Schritt | teilweise, Ablehnungen von Hand |
| Autopilot-Läufe nach Ergebnis | Läufe je Woche und Ergebniswort, davon über 60 Minuten | `autopilot-run-counts.json` in den App-Daten | wird gezählt, noch nicht auswertbar, [laufgrenzen/06](../../.scratch/laufgrenzen/issues/06-zaehlprotokoll-lesen.md) |
| Human Intervention Rate | Eingriffe außerhalb der Gates | Laufjournal, `npm run pr:sitzungen` | teilweise |
| Token und Kosten | Verbrauch je Session, Ticket, Epic | Ansicht „Kosten“ | vorhanden |
| Cost per Delivered Work Item | Kosten der Sessions eines geschlossenen Tickets | „Kosten“ | von Hand |

## Produkt

| Kennzahl | Quelle | Stand |
| --- | --- | --- |
| Outcome Achievement | Urteil G11 gegen das Ziel im Plan | je Plan, qualitativ |
| Beobachteter Nutzen | Usability-Runden, Rückmeldungen, eigener Gebrauch | wenige Beobachtungen, also Tendenz statt Prozent |
| Nutzungszahlen | keine, Minimap hat keine Telemetrie | nicht messbar, so gewollt |

## Regeln

- Keine Kennzahl ist ein Ziel für Menschen oder Agenten. Durchsatz, Ticketzahl und Abdeckung lassen sich ohne Nutzen steigern.
- Geschwindigkeit immer mit einer Gegenzahl lesen: Durchsatz mit Escaped Defects, Cycle Time mit Rework Rate.
- „unbekannt“ und „nicht messbar“ sind gültige Werte. Geschätzte Zahlen heißen „geschätzt“.
- `improve-value-stream` sucht einen Engpass mit zwei unabhängigen Signalen, nicht den schlechtesten Wert.
