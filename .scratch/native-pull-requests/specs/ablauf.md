# Vom ersten Prompt bis zur Wiederaufnahme

[Entscheidungen Q1–Q110](entscheidungen.md) · [Datenvertrag](vertrag.md) · [Clickdummy](../prototype/arbeitsstand/README.md)

## Einstieg und Navigation

```mermaid
flowchart TD
  N["Neuer Arbeitsstand · Liste oder Kürzel"] --> C["Leerer Composer"]
  K["Epic · Feature · Ticket · Session"] --> C
  C -->|Abbrechen| V["Zurück ohne Anlage"]
  C -->|Erste Nachricht senden| A["Stand + Haupt-Worktree + Branch + lokaler Draft"]
  A --> S["Neue Session"]
  S --> H["Startseite · Composer → Historie → PRs → Änderungen"]
  H -->|Senden| S
  H -->|Historie| E["Bestehende Session im ursprünglichen Kontext"]
  E --> H
  H -->|Planung| P["Übergreifend planen · kein Code-Schreibziel"]
  P -->|Bestätigter Vorschlag| B["Weiterer PR · eigene Basis und Arbeitskopie"]
  H -->|Neuer PR und Senden| B
  B --> S
  H --> D["PR-Detail"]
  R["Ribbon · Alle PRs · Liste oder Board"] --> D
  R -->|Neuer PR| W{"Bestehender Stand?"}
  W -->|Ja| H
  W -->|Nein| C
  F["Favoriten im Sidepanel"] --> D
  F -->|Weiterarbeiten| H
  D -->|Composer| S
  D -->|Fremder PR| X{"Lokal arbeiten?"}
  X -->|Zuordnen oder Stand anlegen| H
  X -->|Nur prüfen| T["Temporärer Review-Worktree"]
  X -->|Lesen| D
```

Der Detailkopf zeigt Ziel, Basis, Stufe, Verantwortung und Blocker. Der Composer bleibt an den PR gebunden. Die sechs Tabs trennen Übersicht, Entwicklung, Änderungen, Diskussion, Review und Historie. Aus der Übersicht zurückkehren erhält die Filter. Aus der Session zurückkehren erhält den Arbeitskontext.

## Arbeit, Prüfung und Abschluss

```mermaid
flowchart TD
  I["Idee"] <--> D["Design · Interview und Clickdummy"]
  D <--> R["Refinement · Umfang und Ready-Regeln"]
  R --> W{"Wer arbeitet?"}
  D -->|Direkt umsetzen| E
  W -->|Selbst oder Agent| E["Entwicklung"]
  W -->|Team| C["Übernehmen oder mitarbeiten"]
  C --> E
  W -->|Autopilot| A["Eignung und Auswahl bestätigen"]
  A --> J["Ticket-Worktrees · Arbeitswellen"]
  J -->|Rückfrage| Q["Nur betroffene Aufgabe wartet"]
  Q --> J
  J --> G["Integration und Prüfung im PR-Branch"]
  G --> E
  E --> V["Review vorbereiten · Basis, Checks, Nachweise"]
  V --> U["Review · Produkt, Design, Code"]
  U -->|Korrektur| E
  U -->|Umfang ändern| R
  U -->|Entwurf ändern| D
  U -->|Nachweise und Freigabe| M{"Merge bestätigen?"}
  M -->|Nein| U
  M -->|Ja| Z["Lokal oder auf GitHub in bestätigte Basis mergen"]
  Z --> L["Abhängigkeiten prüfen · Retro anbieten"]
  L --> H{"Arbeitsstand abschließen?"}
  H -->|Nein| I
  H -->|Ja| Y["Archiv"]
  Y -->|Reaktivieren| I
```

Die Pfeile zeigen typische Wege. Stufen sind frei wählbar. Veröffentlichung und Feedback sind in jeder Stufe möglich. Eine manuell gewählte Stufe erteilt keine Freigabe. Alte Nachweise bleiben beim ursprünglichen Commit. Ein neuer Commit verlangt eine neue Bewertung.

## Beziehungen und Lebensdauer

```mermaid
erDiagram
  PROJEKT ||--o{ ARBEITSSTAND : umfasst
  PROJEKT ||--o{ PR : kennt
  ARBEITSSTAND o|--o{ PR : gruppiert
  ARBEITSSTAND ||--o{ BOARDVERWEIS : referenziert
  ARBEITSSTAND ||--o{ SESSION : begleitet
  PR o|--o{ SESSION : bindet
  PR ||--o{ PRUEFSTAND : dokumentiert
  PR ||--o{ AUFTRAG : koordiniert
  AUFTRAG ||--o{ LAUF : startet
  ARBEITSSTAND ||--o{ ARBEITSKOPIE : nutzt
```

Ein neuer Git-Arbeitsstand erhält genau eine Hauptarbeitskopie. Import, fehlendes Git, Archiv oder Verlust können vorübergehend ohne lokale Kopie auskommen. Ein Arbeitsstand verweist auf Board-Objekte, die ihren eigenen Lebenszyklus behalten. Ein PR kann ohne lokale Zuordnung existieren. Ein Planungsdialog braucht keinen PR. Ein konkreter Schreibauftrag hat genau ein Ziel.

## Wo das Zielbild über die heutigen Skills hinausgeht

| Heute | Erforderliche Ergänzung |
| --- | --- |
| start-pr eröffnet bei Verbindung einen GitHub-Draft. | Lokalen Teil getrennt ausführen. Erst die bestätigte Veröffentlichung darf pushen. |
| continue-pr holt main in den Branch. | Beim Öffnen nur lesen. Für gestapelte PRs die vereinbarte Basis prüfen und die Wirkung vorab zeigen. |
| ready-for-orchestrator und implement-feature arbeiten bereichsweit. Der Wächter liest den geöffneten Ordner. | Auf bestätigte Ticket-IDs einschränken und PR, Basis, Quellbranch und Worktree beim Start erneut prüfen. Kein stiller Wechsel zum geöffneten Ordner. |
| prepare-pr-review und prove-pr-done setzen GitHub voraus. | Lokale Prüfungen zulassen. Fehlendes CI-Ergebnis offen lassen. Die Regeln des Projekts bestimmen, ob ein lokaler Merge zulässig ist. |
| release-pr pusht und kommentiert. | Bei lokaler Übergabe nichts veröffentlichen. Ausgehende Inhalte und Empfänger vorab zeigen. |
| ADR 0027 gibt dem Stand eine lokale Projektidentität. | Teilbare Verantwortung und Bezüge von lokalen Pfaden, Favoriten, Entwürfen und Session-Inhalten trennen. Fremde Referenzen explizit auflösen. |

## Sichere Übergabe am Beispiel CSV

Luis übergibt die Tickets 01 und 02 für CSV. Michael arbeitet parallel an der Vorschau. Die Warteschlange enthält zusätzlich Ticket 03 zur Anmeldung. Die Auswahl beschränkt den Lauf auf 01 und 02. Beim Wechsel zur Vorschau bleiben die beiden Schreibziele unverändert. Fragt 02 nach dem Trennzeichen, darf 01 weiterlaufen. Der Orchestrator integriert die geprüften Ergebnisse in den CSV-Branch. Nur die bestätigte Merge-Aktion ändert dessen Zielbranch.

Bei Pause oder externem Merge werden keine neuen Schreiber gestartet. Nach Wiederanlauf prüft Minimap den tatsächlichen Prozess, Auftrag und die Arbeitskopie, bevor eine Reservierung freigegeben wird. Unklare Ausgänge bleiben zur Klärung stehen. Ein externer Merge löscht keine lokale Änderung.
