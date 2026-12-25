# Schritte des Wertstroms

Allgemein gilt für jeden Schritt: **Fehler** eines Agenten bestätigt niemand; der Schritt wird wiederholt oder der Lauf angehalten. **Eskalation** geht an den Menschen am nächsten Gate. **Pause** ist jederzeit möglich, der Stand liegt in den Dateien. Verträge der Skills mit Abbruchregeln: [Skills](skills.md).

**Festhalten** folgt in jeder Phase direkt auf die Entscheidung und schreibt Urteil, Grund und offene Befunde, auch wenn die Arbeit zurückgeht. So kennt der nächste Schritt den Grund. Erst danach verzweigt der Lauf.

## Die 20 Bereiche

| Bereich | Phase | Schritt und Skill |
| --- | --- | --- |
| Opportunity Identification | laufend | `continuous-product-intelligence`, `monitor-release`, `evaluate-outcome` → Idee |
| Idea Intake | Aufnehmen | `intake-work` |
| Triage & Prioritization | Aufnehmen, Discovery | `intake-work`, `triage-prs`, Reihenfolge im Feature Backlog |
| Product Research | Discovery | `feature-discovery-research` |
| Problem Discovery | Discovery | `frame-problem`, `review-plan` |
| Solution Discovery | Lösung | `map-user-journey`, `ui-clickdummy`, `technical-discovery` |
| Requirements Engineering | Lösung | `define-requirements` |
| UX/Product Design | Lösung | `map-user-journey`, `ui-clickdummy` |
| Technical Discovery & Architecture | Lösung | `technical-discovery` |
| Backlog Refinement | Verfeinerung | `slice-tickets`, `trace-value` |
| Delivery Planning | Verfeinerung | `slice-tickets` (Reihenfolge, Blocker), `ready-for-orchestrator` |
| Implementation | Lieferung | `implement-feature`, `implement-ticket`, `factory` |
| Continuous Integration | Lieferung | GitHub-Workflow „Prüfungen“ (`Entwurf grün` im Entwurf, `CI grün` vor dem Merge), `prepare-pr-review` |
| Verification & Testing | Lieferung | `testing`, `integration-review`, `review-quality-attributes`, `prove-pr-done` |
| Validation & Acceptance | Lieferung | `product-review`, Gate G7 bis G9 |
| Release Readiness | Release | `release-readiness` |
| Deployment & Release | Release | Mensch: „Pakete“ und Veröffentlichen |
| Operation & Monitoring | Release | `monitor-release`; bei Störung Hotfix |
| Outcome Evaluation | Wirkung | `evaluate-outcome` |
| Continuous Improvement | Wirkung | `pr-retro`, `improve-value-stream` |

## Aufnehmen

- **Nutzen:** Arbeit beginnt an der richtigen Stelle und nicht doppelt.
- **Auslöser:** ein Anliegen. **Voraussetzung:** keine.
- **Tun:** Bestand suchen, Art und Risiko bestimmen, Profil und Einstieg empfehlen (`intake-work`, Rolle Product Management).
- **Ausgabe:** Plan oder Ticket mit `## Gates`. **Ausgang:** Mensch bestätigt Profil und Einstieg.
- **Weiter:** jede Phase, oder Ende.

## Discovery · G1, G2

- **Nutzen:** Nichts bauen, was niemand braucht. **Auslöser:** Problem oder Nutzen unbelegt.
- **Eingaben:** Plan; optional Dossier, Rückmeldungen.

| Schritt | Skill | Ausgabe | Weiter |
| --- | --- | --- | --- |
| Erforschen (nur `discovery`, `komplex`) | `feature-discovery-research` | Dossier | Rahmen |
| Problem, Hypothese, Ziel, Umfang | `frame-problem` | vier Abschnitte im Plan, Empfehlung | Gegenlesen |
| Gegenlesen, unabhängig | `review-plan problem` | Befunde | Gate |
| G1 und G2 | Mensch | Wert und Grund | weiter · forschen · überarbeiten · parken · verwerfen |
| Festhalten | `run-value-stream` | Zeilen unter `## Gates`, Befunde | nach Entscheidung |

## Lösung · G3, G4, G5

- **Nutzen:** Teure Irrtümer vor dem Bau finden. **Auslöser:** Problem verstanden, oder eine Anforderung ändert sich.
- **Eingaben:** Plan mit Problem, Ziel, Umfang.

| Schritt | Skill | Ausgabe | Weiter |
| --- | --- | --- | --- |
| Anforderungen erheben oder ändern | `define-requirements` | `A1`… mit Quelle und Rang | mit oder ohne Oberfläche |
| Nutzerfluss | `map-user-journey` | Ablauf, Ort, Story Map | Clickdummy |
| Clickdummy | `ui-clickdummy` | Prototyp, Entscheidungen | Technik |
| Technik (nicht `fast`) | `technical-discovery` | Option, Risiken, bei Bedarf ADR | Prüfungen |
| Zwei Prüfungen nebeneinander | `review-plan`, `review-quality-attributes plan` | Befunde | Gate |
| G3 bis G5 | Mensch | Wert und Grund | weiter · anforderungen · entwurf · technik · zurueck |
| Festhalten | `run-value-stream` | `## Gates`, Befunde | nach Entscheidung |

## Verfeinerung · G6

- **Nutzen:** Umsetzung ohne Rückfragen. **Auslöser:** Lösung abgestimmt.

| Schritt | Skill | Ausgabe | Weiter |
| --- | --- | --- | --- |
| Schneiden | `slice-tickets` | Tickets mit Kriterien, Prüfplan, Blockern, Anforderungen | Abdeckung |
| Abdeckung, unabhängig | `trace-value` | Lücken | Bereitschaft |
| Bereitschaft, nur lesend | `ready-for-orchestrator`, Schritte 1 und 3 | baubar oder fehlender Punkt je Ticket nach `DEFINITION_OF_READY.md` | Gate |
| G6 | Mensch | Wert und Grund; bei bereit setzt „Festhalten“ die Tickets auf `ready-for-agent` | bereit · schneiden · zurueck |
| Festhalten | `run-value-stream` | `## Gates`, Befunde | nach Entscheidung |

## Lieferung · G7, G8, G9

- **Nutzen:** belegte Änderung statt behaupteter. **Auslöser:** Tickets bereit.

| Schritt | Skill | Ausgabe | Weiter |
| --- | --- | --- | --- |
| Umsetzen | `implement-feature`, `implement-ticket`, `factory` | Commits, Tests, Belege | Politur, bei `fast` Vorbereiten |
| Polieren | `product-review` | Korrekturen aus Nutzersicht | Vorbereiten |
| Vorbereiten | `prepare-pr-review` | PR, geprüfter Commit, CI, Tickets in der Prüfspalte | ohne grüne CI wählt ein Mensch (nachbessern · pruefen · zurueck), sonst Prüfungen, bei `fast` Belegen |
| Zwei Prüfungen nebeneinander | `integration-review`, `review-quality-attributes aenderung` | Befunde zu diesem Commit | Eintragen |
| Befunde eintragen | `run-value-stream` | `## Comments` der Tickets | Belegen |
| Belegen, unabhängig | `prove-pr-done` | Urteil je Kriterium, Lücken | Gate |
| G7 bis G9 | Mensch | Wert und Grund | fertig · nacharbeit · anforderung · zurueck |
| Festhalten | `run-value-stream` | `## Gates` im Pull Request | nach Entscheidung |
| Nachbessern | `implement-ticket` | behobene Befunde | Vorbereiten, danach alle Prüfungen erneut |
| Mergen, Tickets schließen | Mensch | `main` | Ende der Phase |

Geprüft wird der Stand, der gemergt wird: Jede Änderung am Code führt zurück zum Vorbereiten. „fertig“ führt nur mit vollständigem Beleg zum Mergen. „anforderung“ beendet die Phase; empfohlen ist dann Lösung. Wer nach G6 den Autopilot bauen lässt, übergibt mit `ready-for-orchestrator` und steigt danach mit `continue-pr` wieder ein; nie beides.

## Release · G10

- **Nutzen:** Nutzer erhalten eine Version mit bekanntem Risiko. **Auslöser:** Änderungen auf `main`, die zu Nutzern sollen.

| Schritt | Skill | Ausgabe | Weiter |
| --- | --- | --- | --- |
| Bereitschaft, Notizen | `release-readiness bereitschaft` | Empfehlung, Entwurf der Notes | Gegenprüfung |
| Risiken, unabhängig | `review-quality-attributes` | Befunde | Gate |
| G10 | Mensch | Wert und Grund | freigeben · nacharbeit · verschieben |
| Festhalten | `run-value-stream` | `## Gates` auf eigenem Branch | nach Entscheidung |
| Pakete bauen | Mensch auf GitHub | Release-Entwurf | Entwurf prüfen |
| Entwurf prüfen | `release-readiness entwurf` | Prüfsummen, Herkunft, Text | Veröffentlichen, sonst Gate |
| Veröffentlichen | Mensch | Version | Beobachten, sonst Gate |
| Beobachten | `monitor-release` | Signale, Störung ja oder nein | Ende der Phase |

## Wirkung · G11

- **Nutzen:** Ergebnis beim Nutzer statt Menge an Lieferungen. **Auslöser:** Messzeitpunkt aus dem Ziel.

| Schritt | Skill | Ausgabe | Weiter |
| --- | --- | --- | --- |
| Messen | `evaluate-outcome` | `## Wirkung`, Empfehlung | Gate |
| G11 | Mensch | erreicht · teilweise · verfehlt · unbekannt, Grund | Festhalten |
| Festhalten | `run-value-stream` | `## Gates` auf eigenem Branch | Verbessern |
| Verbessern | `improve-value-stream`, `pr-retro` | höchstens drei Tickets | Ende der Phase |

## Hotfix · G7, G8, G9

- **Nutzen:** Schaden begrenzen, ohne neuen zu machen. **Auslöser:** Störung in einer veröffentlichten Version.

| Schritt | Skill | Ausgabe | Weiter |
| --- | --- | --- | --- |
| Eingrenzen, Ursache | `analyze-incident analyse` | Bug-Ticket mit Wirkung, Ursache | Weg |
| Weg | Mensch | beheben · zurueckziehen · normal | |
| Korrektur | `implement-ticket` | Commit, Test zur Störung | Prüfungen, ohne grüne CI zurück zum Weg |
| Zwei Prüfungen nebeneinander | `integration-review`, `review-quality-attributes` | Befunde | Freigabe |
| G7 bis G9 | Mensch | ja oder nein, Grund | Festhalten |
| Festhalten | `run-value-stream` | Gates und Befunde im Bug-Ticket | Mergen oder zurück zum Weg |
| Mergen | Mensch | `main` | Nachbereitung |
| Zurückziehen | Mensch | Release entfernt | Nachbereitung |
| Nachbereitung | `analyze-incident nachbereitung` | nachgeholte Gates, Prüfung gegen Wiederholung | Ende; nach „beheben“ empfohlen: Release |
