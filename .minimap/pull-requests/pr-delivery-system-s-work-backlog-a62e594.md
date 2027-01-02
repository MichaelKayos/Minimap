---
schema_version: 3
id: "pr-delivery-system-s-work-backlog-a62e594"
title: "Delivery System S – Work Backlog Factory vom Wunsch bis zur Abnahme entwerfen"
stage: "design"
assignees:
  - "Luis85"
collaborators: []
features:
  - "delivery-system"
tickets:
  - ".scratch/delivery-system/issues/36-work-backlog-factory-entwerfen.md"
  - ".scratch/delivery-system/issues/37-factory-im-work-backlog-konfigurieren.md"
  - ".scratch/delivery-system/issues/38-orchestrator-startet-agents-und-worker.md"
  - ".scratch/delivery-system/issues/39-entfernte-worker-nehmen-vom-stapel.md"
  - ".scratch/delivery-system/issues/40-subfactories.md"
  - ".scratch/delivery-system/issues/41-idee-gebuendelt-an-die-factory.md"
  - ".scratch/delivery-system/issues/42-factory-meldet-ready-for-review.md"
  - ".scratch/delivery-system/issues/43-vom-konto-zur-ersten-factory.md"
  - ".scratch/delivery-system/issues/44-uebergaben-zwischen-factories.md"
  - ".scratch/delivery-system/issues/45-subfactory-ausstatten.md"
  - ".scratch/delivery-system/issues/46-minimap-in-minimap.md"
  - ".scratch/delivery-system/issues/49-dieselben-uebergaben-lokal-und-zwischen-factories.md"
claim:
  status: "claimed"
  since: "2027-01-01T17:15:48.249Z"
blocked_by: []
arbeitsstand: null
branch: "delivery-system/s-work-backlog-factory"
base: "delivery-system/v1"
worktree: ".claude/worktrees/delivery-system-s-work-backlog-factory"
created_at: "2027-01-01T17:15:48.249Z"
updated_at: "2027-01-02T00:42:38.378Z"
github: null
---

# Delivery System S – Work Backlog Factory vom Wunsch bis zur Abnahme entwerfen

`pr-delivery-system-s-work-backlog-a62e594` · PR-Akte im Fork · Stufe `design`

## Worum es geht

**Entwurf** · Eine lokale Factory mit eigenen Workern und eine Main-Factory mit Subfactories verwenden dieselben Übergaben. Du ordnest Epics und Features. Der Orchestrator plant die Tickets.

**Nutzen** · Am Ticket siehst du, wer es übernommen hat, was noch auf dich wartet und welcher Stand geprüft wurde.

**Erwartetes Ergebnis** · Im [CSV-Beispiel](../../.scratch/delivery-system/specs/work-backlog-factory-uebergaben.md#derselbe-csv-auftrag-in-beiden-betriebsarten) kommen eine Frage und das spätere Prüfergebnis in denselben Faden zurück. Über eine Veröffentlichung entscheidest du einzeln am Ticket.

```mermaid
flowchart TD
  I[Factory-Inbox] --> J[Journal und Klärung]
  J -->|Auftrag und Feature klar| T[Ticket und lokaler Draft-PR]
  J -->|Bezug unklar| F[Rückfrage im selben Faden]
  F -->|geklärt| J
  T --> K{Kriterien mit Quellen vollständig?}
  K -->|nein| Q[Am Ticket nachfragen]
  Q -->|Antwort einarbeiten| K
  K -->|ja| O[Ausführbare Arbeit nach Priorität übergeben]
  O -->|Lokal| L[Eigene Factory übernimmt]
  O -->|Verbund| S[Eine Subfactory übernimmt]
  L --> W[Umsetzung und getrennte Prüfung]
  S --> W
  W -->|Frage| R[Gleiche Frage im zuständigen Faden]
  R -->|Antwort| W
  W -->|Geprüfter Stand oder weiterer Befund| A[Mensch erhält Ergebnis und Urteil]
```

**Vorhaben:** Agenten und Mensch arbeiten über Minimap zusammen

## Tickets

- `.scratch/delivery-system/issues/36-work-backlog-factory-entwerfen.md` · [Entwurf besprechen](../../.scratch/delivery-system/issues/36-work-backlog-factory-entwerfen.md) · offen
- `.scratch/delivery-system/issues/37-factory-im-work-backlog-konfigurieren.md` · [Factory konfigurieren](../../.scratch/delivery-system/issues/37-factory-im-work-backlog-konfigurieren.md) · offen
- `.scratch/delivery-system/issues/38-orchestrator-startet-agents-und-worker.md` · [Orchestrator startet Agents und Worker](../../.scratch/delivery-system/issues/38-orchestrator-startet-agents-und-worker.md) · offen
- `.scratch/delivery-system/issues/39-entfernte-worker-nehmen-vom-stapel.md` · [Entfernte Worker](../../.scratch/delivery-system/issues/39-entfernte-worker-nehmen-vom-stapel.md) · offen
- `.scratch/delivery-system/issues/40-subfactories.md` · [Subfactory verbinden](../../.scratch/delivery-system/issues/40-subfactories.md) · offen
- `.scratch/delivery-system/issues/41-idee-gebuendelt-an-die-factory.md` · [Idee gebündelt übergeben](../../.scratch/delivery-system/issues/41-idee-gebuendelt-an-die-factory.md) · offen
- `.scratch/delivery-system/issues/42-factory-meldet-ready-for-review.md` · [Bereit zur Review melden](../../.scratch/delivery-system/issues/42-factory-meldet-ready-for-review.md) · offen
- `.scratch/delivery-system/issues/43-vom-konto-zur-ersten-factory.md` · [Vom Konto zur Factory](../../.scratch/delivery-system/issues/43-vom-konto-zur-ersten-factory.md) · offen
- `.scratch/delivery-system/issues/44-uebergaben-zwischen-factories.md` · [Kanalvertrag zwischen Factories](../../.scratch/delivery-system/issues/44-uebergaben-zwischen-factories.md) · zur Abnahme
- `.scratch/delivery-system/issues/45-subfactory-ausstatten.md` · [Subfactory ausstatten](../../.scratch/delivery-system/issues/45-subfactory-ausstatten.md) · offen
- `.scratch/delivery-system/issues/46-minimap-in-minimap.md` · [Abnahme: Minimap in Minimap](../../.scratch/delivery-system/issues/46-minimap-in-minimap.md) · offen
- `.scratch/delivery-system/issues/49-dieselben-uebergaben-lokal-und-zwischen-factories.md` · [Dieselben Übergaben lokal und zwischen Factories](../../.scratch/delivery-system/issues/49-dieselben-uebergaben-lokal-und-zwischen-factories.md) · offen

## Von Hand prüfen

- Dieselbe Anfrage lokal und im Verbund aufgeben. Den Anspruch kontrollieren, Q18 einmal beantworten und das Ergebnis mit den Belegen zu E1 vergleichen.
- Tablet schließen. A und B übernehmen aus der bestätigten Liste. Bei Q18 wartet die Statusspalte. Beim Wiederöffnen erscheinen Frage und Prüfergebnis jeweils einmal.
- Die Bestätigung einer Übernahme verlieren. Bis zur Klärung darf kein zweiter Schreiber beginnen.
- Einen konkreten Wunsch, eine unklare Nachricht und Feedback zu laufender Arbeit vergleichen.
- Für denselben Wunsch einmal eine Regel aus dem Feature entfernen. Das Paar entsteht sofort und wartet auf Q17. Erst nach der Antwort darf der Worker umsetzen.
- Die vorgeschlagene Besetzung vor Aktivierung ändern. Suche und Export müssen weiter denselben Ablauf verwenden.
- Das erste Epic blockieren und während des Ersatzauftrags die Frage beantworten.
- Eine nur lesende Worker-Vorlage auswählen und den betroffenen Schritt in der Vorschau prüfen.
- Eine Prüfung mit Befund durchspielen. Nach einer Korrektur und einem weiteren Befund müssen Stand und beide Befunde vorliegen.
- Den Weg vom Journal zum lokalen Draft-PR und zurück zum Ergebnis verfolgen.

## Offen

- Für [Ticket 49](../../.scratch/delivery-system/specs/work-backlog-factory-anspruch.md) den Abgleich mit PR 50, die bestätigte Herkunft und den Ausschluss eines zweiten Starts nach einem Absturz unabhängig prüfen.
- Die Übernahme vorhandener Tickets mit gemeinsamem PR und die Rechte beim Wechsel einer Besetzung prüfen.
- Der Designstand wird im Fork `Luis85/Minimap-Fork` mit [PR 30](https://github.com/Luis85/Minimap-Fork/pull/30) zusammengeführt. Umsetzung und Merge nach `main` bleiben offen.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- [Übernahme bei geschlossenem Tablet](../../.scratch/delivery-system/specs/work-backlog-factory-anspruch.md) führt die Entscheidung aus dem Projektchat bis zur Zuständigkeit für alle Tickets eines Pakets.
- [Gemeinsame Übergaben](../../.scratch/delivery-system/specs/work-backlog-factory-uebergaben.md) und [Weg zur laufenden Factory](../../.scratch/delivery-system/specs/work-backlog-factory-reise.md) verbinden die Entscheidungen zu beiden Betriebsarten mit den Tickets 37 bis 46.
- [Work Backlog Factory](../../.scratch/delivery-system/specs/work-backlog-factory.md) beschreibt das erste Inkrement und seine Grenzen.
- [Einrichtung und Vorschau](../../.scratch/delivery-system/specs/work-backlog-factory-konfiguration.md) zeigt die änderbaren Vorschläge für die Rollen eines gemeinsamen Ticket-Workflows. Der Orchestrator übernimmt [Kriterien mit Quellen](../../.scratch/delivery-system/specs/work-backlog-factory-ablauf.md#was-im-ticket-steht).
- [Beispieldurchlauf](../../.scratch/delivery-system/specs/work-backlog-factory-ablauf.md) und [Software-Design](../../.scratch/delivery-system/specs/work-backlog-factory-architektur.md) zeigen die Auswahl, die getrennte Prüfung und den Wiederanlauf.
- Der [gemeinsame Überblick](../../.scratch/delivery-system/spec.md) verbindet die Produktvision mit Projektchat, Session-Dienst und Factory. App, aktive Workflows und Teamkonfiguration bleiben unverändert.

</details>

## Prüfung

<details>
<summary>Prüfungen am Factory-Entwurf im Quellzweig</summary>

- Der [Prüfplan](../../.scratch/delivery-system/issues/36-work-backlog-factory-entwerfen.md) enthält die offenen Kriterien für das Designreview.
- [Technische Vorprüfung zur Vergabe in Ticket 49](../../.scratch/delivery-system/specs/work-backlog-factory-anspruch-pruefung.md) mit drei lokalen Klonen, 37 bestandenen Kanaltests auf dem [Stand von PR 50](https://github.com/Luis85/Minimap-Fork/commit/543a9e01b4a6c073b055a103fc4c0b3f91611e23) und 60 modellierten Reihenfolgen. Kein Lauf mit echten Cloud-Konten.
- Ticket 36 trägt elf Anforderungen und sieben offene Kriterien. Der ergänzende Plan mit vierzehn Anforderungen trennt den Kanalvertrag in Ticket 44 von den gemeinsamen Übergaben in Ticket 49. Die Designprüfungen sind offen.
- `npm run check:fast -- origin/delivery-system/v1` zur Einrichtung und Rollenzuordnung. 2.441 von 2.444 Tests bestanden, drei Zeitüberschreitungen. Beim [Nachlauf beider betroffenen Dateien](../../.scratch/delivery-system/issues/36-work-backlog-factory-entwerfen.md#comments) mit einem Worker bestanden alle 27 Tests mit unveränderten Zeitgrenzen. Die Prüfung mit `oxlint` war erfolgreich. Die Typprüfung entfiel für die reine Dokumentationsänderung.
- `npm run quality:change -- --base origin/delivery-system/v1` hat die Änderung als Dokumentation erkannt und die Codeanalyse ausgelassen.
- Die Angaben betreffen den Entwurf auf `delivery-system/s-work-backlog-factory`. Die [Prüfungen von PR 30](https://github.com/Luis85/Minimap-Fork/pull/30/checks) beziehen sich auf den Integrationsstand. Ein ausführbarer Factory-Workflow ist nicht Teil dieses Entwurfs.

</details>

## Kommentare
