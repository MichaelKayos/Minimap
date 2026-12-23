# Wertstrom

Der Wertstrom führt eine Idee, ein Feature, einen Fehler oder eine technische Änderung bis zur bewerteten Wirkung beim Nutzer. Er hat zwei Ebenen:

- **Workflow:** wann und warum etwas geschieht. Zustände, Gates, Entscheidungen, Zuständigkeit. Acht BPMN-Dateien unter `.minimap/workflows/wertstrom*.bpmn`.
- **Skillkette:** wie es geschieht. Jeder Schritt ruft einen Skill aus `.claude/skills/`, der auch allein läuft.

| Dokument | Inhalt |
| --- | --- |
| [Schritte](wertstrom/schritte.md) | Die 20 Bereiche und jeder Schritt mit Auslöser, Eingaben, Ausgaben und Ausgang |
| [Skills](wertstrom/skills.md) | Bestand, Verträge, Lücken und welcher Skill welche Fähigkeit abdeckt |
| [Gates](wertstrom/gates.md) | G1 bis G11: automatische Kriterien, Prüfung, Entscheidung |
| [Artefakte](wertstrom/artefakte.md) | Wo was steht und wie die Spur von der Chance zur Wirkung läuft |
| [Kennzahlen](wertstrom/metriken.md) | Was messbar ist, was nicht, und was nicht als Ziel taugt |
| [Validierung](wertstrom/validierung.md) | Acht Szenarien mit Nachweis und Grenzen |
| [Produktlücken](wertstrom/luecken.md) | Was Minimap fehlt, nach Priorität, mit Tickets |

## Phasen

```mermaid
flowchart LR
  A[Aufnehmen] --> W{Nächste Phase?}
  W --> D[Discovery · G1 G2] --> W
  W --> L[Lösung · G3 G4 G5] --> W
  W --> V[Verfeinerung · G6] --> W
  W --> B[Lieferung · G7 G8 G9] --> W
  W --> R[Release · G10] --> W
  W --> O[Wirkung · G11] --> W
  W --> H[Hotfix · G7 G8 G9] --> W
  W --> E((Ende))
```

Die Reihenfolge ist eine Empfehlung. Nach jeder Phase wählt ein Mensch die nächste, auch rückwärts. Der Wertstrom ist damit kein Wasserfall:

- **Parallel:** Ein Lauf gehört zu einem Gegenstand. Discovery für einen Plan läuft neben der Lieferung eines anderen. Innerhalb einer Phase laufen unabhängige Prüfungen nebeneinander, die Umsetzung verteilt `implement-feature` auf Subagenten.
- **Schleifen:** Jedes Gate kann an den Schritt zurückgeben, zu dem der Befund gehört.
- **Einstieg überall:** `intake-work` empfiehlt die erste Phase, deren Gate noch nicht belegt ist.

## Benutzen

### In Minimap

1. Öffne den Worktree des Pull Requests als Umgebung (`start-pr` legt ihn an). Die Schritte arbeiten im geöffneten Ordner, damit jede Phase die Dateien der vorigen sieht.
2. Starte unter „Workflows“ die Phase, die ansteht, etwa „Wertstrom: Lieferung“. Eingaben: der Pfad von Plan oder Ticket, das Profil und der Anlass, also warum diese Phase jetzt. Wer Gates auslässt, nennt sie dort mit Grund.
3. Jeder Schritt öffnet eine Session. Beende sie, wenn sie fertig ist, und bestätige dann den Schritt mit seinen Werten. Solange irgendeine Session im Ordner offen ist, auch eine nur lesende oder dein eigener Chat, startet der nächste schreibende Schritt nicht. Der Lauf steht dann auf „Blockiert“: Session beenden und „Wiederholen“.
4. An einem Gate gibst du Wert und Grund ein. Ein eigener Schritt hält beides samt offenen Befunden fest, bevor es weitergeht. Ein unbekannter Wert führt immer zur selben Frage zurück, nie weiter.

Der Workflow **Wertstrom** verbindet alle Phasen zu einem Lauf. Vor seinem ersten Start muss jede Phase, die er aufruft, einmal selbst gestartet und dabei freigegeben worden sein; sonst weist Minimap den Aufruf ab ([Lücke 1](wertstrom/luecken.md)). Einzelne Phasen brauchen das nicht. Für den Anfang sind sie der einfachere Weg.

Der Hauptlauf löst sich von seiner Phase, wenn die App neu startet oder ein Schritt der Phase blockiert, scheitert oder abgelehnt wird ([Lücke 2](wertstrom/luecken.md)). Die Phase läuft weiter, der Hauptlauf steht auf „Blockiert“: erst die Phase zu Ende führen, dann beim Aufruf „Ausführung prüfen“ und als erledigt bestätigen.

Profil und Gegenstand gelten für den ganzen Hauptlauf. Ändert sich eines, etwa weil eine kleine Änderung doch einen Vertrag berührt, beende den Lauf und starte neu; der Stand liegt in den Dateien.

Eine unveröffentlichte Schwachstelle gehört in keinen Lauf: Lauf abbrechen und den privaten Weg wählen, bis die Korrektur veröffentlicht ist.

### Ohne die Workflow-Steuerung

`run-value-stream <Plan oder Ticket>` in einer Session. Der Skill liest den Stand aus den Dateien, wählt den nächsten Skill und hält an jedem Gate. Er setzt auch unterbrochene Arbeit fort. Nicht beides zugleich für denselben Gegenstand.

### Ein einzelner Skill

Jeder Skill läuft allein, etwa `review-plan <Plan> anforderungen` oder `trace-value <Plan>`.

## Profile

`intake-work` empfiehlt ein Profil, ein Mensch bestätigt es. Ein unbekannter Name läuft den vollen Weg.

| Profil | Wofür | Einstieg | Was entfällt |
| --- | --- | --- | --- |
| `fast` | Kleiner Fehler, kleine Erweiterung, Pflege: Problem und Lösung bekannt, ein Bereich, umkehrbar, kein Vertrag, keine Daten, keine Rechte | Lieferung | G1 bis G6 mit Grund; Technikklärung; Politur; Prüfung von Zusammenspiel und Qualität. Es bleibt: CI, unabhängiger Beleg durch `prove-pr-done`, Entscheidung |
| `standard` | Neues Feature, Erweiterung, Refactoring, UX-Verbesserung | Erste offene Phase | Recherche |
| `discovery` | Neue Idee, Spike, Machbarkeitsnachweis | Discovery | Nichts. Endet oft nach G2 oder G5, das ist ein gültiges Ergebnis |
| `komplex` | Neuer Vertrag, Migration, Sicherheitsgrenze, mehr als zwei Bereiche, schwer umkehrbar | Erste offene Phase | Nichts |
| `hotfix` | Nutzer blockiert oder Daten in Gefahr in einer veröffentlichten Version | Hotfix | G1 bis G6, danach nachgeholt |

| Art der Arbeit | Profil | Weg |
| --- | --- | --- |
| Neue Produktidee | `discovery` | Discovery → Lösung → Verfeinerung → Lieferung → Release → Wirkung |
| Neues Feature, Erweiterung | `standard` | Lösung → Verfeinerung → Lieferung |
| Fehler | `fast` | Lieferung |
| Refactoring, technische Verbesserung | `standard`, bei neuem Vertrag `komplex` | Lösung ohne Oberfläche → Verfeinerung → Lieferung |
| Sicherheitskorrektur | `komplex`, veröffentlicht und ausnutzbar `hotfix` | nie `fast` |
| UX-Verbesserung | `standard` | Lösung mit Ablauf und Clickdummy → Verfeinerung → Lieferung → Wirkung |
| Spike, Machbarkeitsnachweis | `discovery` | Discovery oder nur `technical-discovery`; Code wird verworfen |
| Release | `standard` | Release → Wirkung |
| Pflege | `fast` | Lieferung |

Ein ausgelassenes Gate steht mit „übersprungen“ und Grund unter `## Gates`. Ohne Grund meldet `npm run wertstrom:spur` eine Lücke.

## Rollen

| Rolle | Skills | Entscheidet |
| --- | --- | --- |
| Product Management | `intake-work`, `frame-problem`, `feature-discovery-research`, `continuous-product-intelligence`, `evaluate-outcome` | Mensch: G1, G2, G11 |
| Requirements Engineering | `define-requirements`, `slice-tickets`, `trace-value` | Mensch: G3, G6 |
| UX und UI | `map-user-journey`, `ui-clickdummy`, `design-system-audit`, `live-check` | Mensch: G4 |
| Architektur | `technical-discovery`, `foundation-review` | Mensch: G5 |
| Entwicklung | `implement-ticket`, `implement-feature` | keine |
| Qualitätssicherung | `testing`, `review-plan`, `integration-review`, `product-review`, `prove-pr-done` | Mensch: G7, G8, G9 |
| Sicherheit | `review-quality-attributes` | Mensch, zusammen mit G5, G9, G10 |
| DevOps | `release-readiness`, `monitor-release`, `analyze-incident` | Mensch: G10, Hotfix |
| Delivery Management | `run-value-stream`, PR-Skills, `ready-for-orchestrator`, `improve-value-stream` | Mensch: Phase, Abbruch |

Eine Person kann mehrere Rollen haben. Fest sind diese Regeln:

- **Orchestrator:** der Workflow oder `run-value-stream`. Er verantwortet das Gesamtergebnis und prüft Berichte an der Quelle.
- **Unabhängig:** Wer etwas erarbeitet hat, prüft es nicht. Prüfungen laufen in einer neuen Session oder einem neuen Subagenten, nur lesend, und bekommen Gegenstand und Commit, nicht die Meinung des Autors.
- **Übergabe:** immer der Pfad des Gegenstands und der Commit, nie eine Nacherzählung.
- **Parallel:** nur, was unabhängig ist und nicht dieselben Dateien schreibt. Umfang nach dem Ressourcenbudget in `AGENTS.md`.
- **Widerspruch:** Der Orchestrator prüft die Quelle selbst. Bleibt er offen, entscheidet ein Mensch mit beiden Positionen vor sich.
- **Drei Fehlschläge** am selben Gate aus demselben Grund: anhalten und einen Menschen fragen.

Nur Menschen mergen, schließen Tickets, starten Pakete, veröffentlichen und ziehen zurück.

## Erweitern

**Skill ändern oder ergänzen:** Vertrag wie in [Skills](wertstrom/skills.md#vertrag), dann in die Tabelle dort eintragen. In der Beschreibung keinen Doppelpunkt mit Leerzeichen verwenden, sonst fehlt der Skill in der Auswahl des nativen Chats.

**Workflow ändern:** den Entwurf im Editor bearbeiten, dann

1. `npx vitest run tests/unit/shared/workflows/bpmn/wertstrom.test.ts`
2. den Teilworkflow unter neuer Version veröffentlichen,
3. im Hauptworkflow die Version des Aufrufs setzen und ihn ebenfalls neu veröffentlichen.

Beim Bearbeiten gelten sechs Regeln, die der Test prüft:

- Keine neue Session verlangt „Voll“: Minimap gibt ihr höchstens „Bearbeiten“, und der ganze Workflow startet sonst nicht.
- Jede Entscheidung über ein Gate wird festgehalten, bevor sie wirkt.
- Der Standardweg nach einer Entscheidung führt zur selben Frage zurück.
- Parallele Schritte lesen nur.
- Feldnamen der Ausgaben sind je Teilworkflow eindeutig.
- Ein Auftrag beginnt nicht mit `/` oder `!`; Minimap sendet ihn sonst nicht.

**Phase ergänzen:** neuer Teilworkflow mit den Eingaben `gegenstand`, `profil` und `anlass`, Aufruf im Hauptworkflow mit Frist (ohne eigene Frist endet ein Aufruf nach einer Minute), Zeile in `run-value-stream`.
