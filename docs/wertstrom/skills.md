# Skills des Wertstroms

63 Skills unter `.claude/skills/`: 40 kamen nicht aus dem Wertstrom, 23 sind neu. Neue entstanden nur, wo kein vorhandener die Fähigkeit abdeckte.

## Vertrag

Jeder neue Skill trägt oben eine Tabelle „Contract“: Auslöser, Voraussetzungen, Pflicht- und Zusatzeingaben, Werkzeuge, erlaubte Aktionen, Ausgabe, Artefakte, Qualität, Abbruch, Fehler, Prüfung, Nachfolger. Darunter Schritte mit je einem „Done when“. Er läuft allein und braucht nur den Pfad seines Gegenstands.

## Neue Skills

| Skill | Zweck | Eingabe | Ausgabe | Nachfolger |
| --- | --- | --- | --- | --- |
| `run-value-stream` | Orchestriert und setzt fort | Anliegen, Plan oder Ticket | Stand, `## Gates` | Skill der nächsten Phase |
| `intake-work` | Einordnen, Profil, Einstieg | Anliegen | Plan oder Ticket | Einstiegsphase |
| `frame-problem` | Problem, Hypothese, Ziel, Umfang | Plan | vier Abschnitte | `review-plan` |
| `define-requirements` | Anforderungen und ihre Änderung | Plan | `A1`… | `map-user-journey`, `technical-discovery` |
| `map-user-journey` | Ablauf, Ort, Story Map | Plan | Entwurf | `ui-clickdummy` |
| `technical-discovery` | Optionen, Risiken, ADR, Spike | Plan oder Frage | Entscheidung | `slice-tickets` |
| `slice-tickets` | Senkrechte Tickets | Plan | Tickets | `trace-value` |
| `review-plan` | Unabhängig gegenlesen | Plan, Modus | Befunde | Gate |
| `review-quality-attributes` | ISO 25010, Sicherheit, Leistung | Plan oder Commits | Urteil je Merkmal | Gate |
| `trace-value` | Lücken in der Spur | Plan | Abdeckung, Lücken | Gate |
| `deliver-pr` | Delivery Manager für große und kritische Pull Requests: führt ihn und den Nutzer bis zum Merge nach `main`, klärt Abhängigkeiten, lässt Inkremente von Factory Workern bauen, hält die CI im Fluss | Pull Request | Weg nach `main`, Lieferakte, Merge auf das Ja des Nutzers | `pr-retro`, `evaluate-outcome` |
| `integrate-stack` | Integration Manager für aufeinander aufbauende Pull Requests (PR-Stapel): zeigt, wo er zurückliegt oder Konflikte hat, nimmt Lieferungen aus Forks an, legt die Reihenfolge des Nachziehens fest | Unterster Pull Request, wahlweise Fork | Stand des Stapels, Integrationsakte, Aufträge | `continue-pr`, `deliver-pr` |
| `factory` | Delivery Manager eines großen Vorhabens: schneidet Pakete, gibt Startprompts für Sitzungen auf anderen Maschinen und Abos aus, prüft und übernimmt Lieferungen, spricht allein mit dem Nutzer. Gesteuert über Dateien auf dem Koordinationsbranch. Nicht für einzelne Tickets | Pull Request | Pakete, Koordination, übernommener Stand | `factory-worker`, `final-check`, `prepare-pr-review` |
| `factory-worker` | Nimmt ein Paket einer Factory, baut es auf eigenem Branch und liefert es an den Delivery Manager | Pull Request, wahlweise Paket | Commits, Paket-PR, Ergebnis in der Paketdatei | `factory` |
| `steer-architecture` | Solution Architektur: verantwortet Architekturdokument, ADRs und Architekturpläne, prüft regelmäßig die Konformität, schreibt den Verbesserungsplan und lässt die Zielarchitektur in Inkrementen bauen | Wahlweise Ebene oder Pull Request | Bericht mit Verbesserungsplan, Tickets, Aufträge, Architekturakte | `manage-product`, `deliver-pr` |
| `session-channel` | Gemeinsamer Kanal für mehrere Sessions mit festen Rollen, auch verschiedener Werkzeuge: Nachrichten, Fragen, Aufträge und Stand über einen Git-Branch, ein Startprompt für alle. Für Pakete eines Pull Requests `factory` | Vorhaben, Rollen | Kanal auf eigenem Branch, Startprompt | – |
| `product-team` | Setzt aus einer neuen Session ein ganzes Produkt-Team auf oder stellt es wieder her: Branches, Dokumente, Kanal, ein Auftrag je Rolle, Start der Sessions. Wird selbst zur Inbox und fragt, was als Nächstes gebaut wird | Repository, Rollen, Grenzen | Laufendes Team, `koordination/<thema>` | `intake-work` |
| `support-users` | Support: hilft Nutzern, nimmt Feedback und Beschwerden auf, pflegt die FAQ, bereitet Nutzerprobleme auf | Meldung, Issue | Antwort, `feedback.md`, `docs/faq.md` | `manage-product`, `analyze-incident` |
| `release-readiness` | Freigabe vorbereiten, Entwurf prüfen | Commit | Empfehlung, Notes | Mensch |
| `monitor-release` | Signale nach dem Release | Version | Störung ja oder nein | `analyze-incident`, `evaluate-outcome` |
| `analyze-incident` | Störung, Ursache, Nachbereitung | Meldung | Bug-Ticket | `implement-ticket` |
| `evaluate-outcome` | Wirkung gegen Ziel | Plan | `## Wirkung` | `improve-value-stream` |
| `improve-value-stream` | Engpass finden, Skills und Wissen pflegen | Zeitraum | Tickets | `intake-work` |

## Vorhandene Skills in der Kette

Ihre Dateien sind unverändert. Der Vertrag steht hier, soweit die Kette ihn braucht.

| Skill | Rolle in der Kette | Eingabe | Ausgabe | Grenze |
| --- | --- | --- | --- | --- |
| `idea`, `improve`, `invent` | Eine Idee im Interview ausarbeiten, statt sie nur einzuordnen | Thema oder vorhandene Idee | Ideennotiz, Arbeitsstand, lokaler Pull Request | führen das Interview selbst; danach weiter bei der ersten offenen Phase |
| `continuous-product-intelligence` | Chancen, Markt, Wettbewerb | Thema | Wissensbasis | entscheidet nichts |
| `feature-discovery-research` | Recherche zu einem Feature | Epic oder Feature | Dossier | baut nichts |
| `ui-clickdummy` | Prototyp und Iteration | Ablauf, Fragen | Clickdummy | nicht `src/` |
| `ready-for-orchestrator` | Bereitschaft je Ticket, nach G6 auf Wunsch Übergabe an den Autopilot | Bereich | baubar oder nicht | vor G6 nur Schritte 1 und 3 |
| `implement-ticket`, `implement-feature` | Umsetzung mit Subagenten | Ticket, Bereich | Commits, Belege | kein Merge |
| `testing` | Teststrategie, richtige Ebene | Änderung | Tests | Referenz, kein Ablauf |
| `debug-server` | Am laufenden Server lauschen, messen und auswerten | Server, Verdacht | Befunde mit Zahlen | nur lesen, kein Neustart |
| `live-check` | Ansehen in der echten App | Änderung | Bilder | eigenes Profil |
| `integration-review` | Zusammenspiel, unabhängig | Commitbereich | Befunde | ändert nichts am Produkt; in der Kette „nur im Chat“ |
| `product-review` | Nutzersicht und Politur | Feature | Korrekturen | vor den Prüfungen |
| `final-check` | Aufbau einer fertigen Änderung prüfen: Abstraktionen, Schnittstellen, Doppeltes, Erweiterbarkeit | Pull Request, Branch oder Pfad | Befunde, gewählte gleich umgesetzt | vor `prepare-pr-review`; Fehler sucht `code-review`, Zusammenspiel `integration-review` |
| `prepare-pr-review`, `prove-pr-done` | Übergabe, unabhängiger Beleg | Pull Request | CI, Urteil | Mensch mergt |
| `manage-product`, `decision-brief` | Produktmanagement: Lage, Reihenfolge, Kanal zwischen Sessions, normale Features mit eigenem Team, eine Entscheidung vorbereiten | Lagebild, Feedback, Frage | Lagebericht, Reihenfolge, `docs/entscheidungen/` | Mensch entscheidet Ziele, Merge, Release |
| `pr-retro` | Retro eines Pull Requests | Pull Request | `docs/retros/` | ein PR |
| `foundation-review`, `design-system-audit` | Wiederkehrende Prüfung des Ganzen | Repo | Bericht, Tickets | laufend, keine Phase |
| `start-pr`, `continue-pr`, `claim-pr`, `contribute-to-pr`, `release-pr`, `block-pr`, `stage-pr`, `ready-for-dev-pr`, `ready-for-feedback-pr`, `sync-prs`, `triage-prs`, `update-pr`, `pr-report` | Pull Request als Inkrement führen | Pull Request | Datensatz, Labels | neben jeder Phase |

`triage-prs`, `stage-pr` und die Stufen bleiben die Sicht auf den Pull Request, der Wertstrom die Sicht auf den Gegenstand. Entsprechung: Discovery `ideation`, Lösung `design`, Verfeinerung `refinement`, Lieferung `in-development` und `in-review`.

## Abdeckung der geforderten Fähigkeiten

Zusammengefasst, wo dieselbe Eingabe, derselbe Autor und dasselbe Ergebnis zusammengehören; getrennt, wo eine unabhängige Prüfung nötig ist.

| Gruppe | Fähigkeit → Skill |
| --- | --- |
| Product Management | Opportunity Analysis, Product, Competitor, User Research → `continuous-product-intelligence`, `feature-discovery-research` · Problem Definition, Hypothesis, Opportunity Assessment, Scope, MVP → `frame-problem` · Product Vision → `PRODUCT.md`, Abgleich in `frame-problem` · Prioritization → `intake-work` (Risiko, Profil), `triage-prs` (Pull Requests); die Reihenfolge der Ideen setzt ein Mensch im Feature Backlog |
| Requirements Engineering | Stakeholder, Elicitation, Analysis, Use Cases, Business Rules → `define-requirements` · User Stories, Acceptance Criteria → `slice-tickets` · Quality Review → `review-plan` · Traceability → `trace-value` |
| UX und Design | Journey, Informationsarchitektur, Story Mapping → `map-user-journey` · Interaction, UI Design, Prototype → `ui-clickdummy` · Usability, Design Validation → `review-plan loesung`, `product-review` als Prüfung durch Agenten; Runden mit Nutzern führt ein Mensch, kein Skill · Accessibility → `review-quality-attributes` |
| Software Engineering | Repository Analysis, Technical Discovery, Architecture, ADR, Planning, Tech Debt → `technical-discovery`, `foundation-review` · Decomposition → `slice-tickets` · Orchestration, Implementation, Refactoring, Code Review → `implement-feature`, `implement-ticket` · Integration Review → `integration-review` |
| Quality Assurance | Test Strategy, Test Cases, Automated, E2E → `testing` · Security, Performance → `review-quality-attributes` · Verification → `prove-pr-done` · Product Validation, Polishing → `product-review` · Gap Analysis → `trace-value` |
| Release und Betrieb | Readiness, Notes, Preparation, Operational Readiness → `release-readiness` · Monitoring → `monitor-release` · Incident → `analyze-incident` · Outcome → `evaluate-outcome` |
| Continuous Improvement | Product Review → `product-review`, `foundation-review` · User Feedback → `monitor-release`, `continuous-product-intelligence` · Market → `continuous-product-intelligence` · Retrospective → `pr-retro` · Root Cause → `analyze-incident` · Process, Skill Improvement, Knowledge → `improve-value-stream` |

## Externe Skills

Einige Skills nutzen `mattpocock-skills` (Grilling, Research, Diagnose), wenn das Plugin installiert ist. Keiner setzt es voraus.
