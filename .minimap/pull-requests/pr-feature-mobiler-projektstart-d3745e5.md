---
schema_version: 3
id: "pr-feature-mobiler-projektstart-d3745e5"
title: "Remote Control – Projektstart am Handy mit Tagesüberblick und Agenten-Chats entwerfen"
stage: "design"
claim:
  status: "claimed"
  since: "2027-01-01T11:47:40.070Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/mobiler-projektstart"
base: "main"
worktree: ".claude/worktrees/feature-mobiler-projektstart"
created_at: "2027-01-01T11:47:40.070Z"
updated_at: "2027-01-01T19:08:01.134Z"
github:
  number: 28
  url: "https://github.com/Luis85/Minimap-Fork/pull/28"
  node_id: "PR_kwDOWhOD9c8AAAABcEmc8A"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "stage:design"
    - "claimed"
  milestone: null
  head_sha: "a6892318b02d69ed4655beaa6712dbad4544fc27"
  head_repository: "Luis85/Minimap-Fork"
  cross_repository: false
  maintainer_can_modify: false
  mergeable: "mergeable"
  merge_state: "clean"
  auto_merge: false
  review_decision: null
  review_requests: []
  reviews: []
  checks:
    passing: 2
    failing: 0
    pending: 0
    skipped: 22
    failing_names: []
  additions: 1381
  deletions: 0
  changed_files: 9
  commits: 11
  comments: 0
  closing_issues: []
  created_at: "2027-01-01T11:56:01Z"
  updated_at: "2027-01-01T15:29:07Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2027-01-01T19:08:01.134Z"
features:
  - "remote-control"
---

# Remote Control – Projektstart am Handy mit Tagesüberblick und Agenten-Chats entwerfen

`pr-feature-mobiler-projektstart-d3745e5` · [#28](https://github.com/Luis85/Minimap-Fork/pull/28) · Stufe: design

## Worum es geht

**Was:** Nach der Projektwahl auf dem Handy schreibe ich im fortlaufenden Minimap-Chat des Projekts. Hier laufen meine Aufgaben, Rückfragen und Ergebnisse zusammen. Ich kann einen Agenten-Chat öffnen oder einen offenen Pull Request ansehen. Beim ersten Öffnen des Tages zeigt Minimap je Projekt und Gerät einen kurzen Überblick aus belegten Projektdaten.

**Nutzen:** Wer schon eine Aufgabe hat, kann sie direkt eingeben. Wer Orientierung braucht, sieht den letzten Stand und einen begründeten nächsten Schritt.

**Outcome:** Im Durchlauf sollen der erste Auftrag ohne Umweg über eine Agentenliste und eine eindeutige Antwort bei zwei parallel laufenden Aufgaben gelingen. Eine Statusmeldung allein löst keinen Modellaufruf aus.

```mermaid
flowchart TD
    P[Projekt öffnen] --> S[Minimap · ein Chat je Projekt]
    S -. einmal am Tag .-> T[Tagesüberblick aus Projektdaten]
    S --> N[Aufgabe schreiben]
    S --> F[Auf eine offene Frage antworten]
    S --> R[Chat oder PR öffnen]
    N --> A[Arbeit an Worker delegieren]
    F --> B[Wartenden Schritt fortsetzen]
    A --> E[Ein geprüftes Ergebnis zur Freigabe]
```

**Vorhaben:** Von unterwegs weiterarbeiten

[Überblick](../../.scratch/remote-control/specs/projektstart.md) · [Bildschirm](../../.scratch/remote-control/specs/projektstart/bildschirm.md) · [Anwendungsfälle](../../.scratch/remote-control/specs/projektstart/anwendungsfaelle.md) · [Datenmodell](../../.scratch/remote-control/specs/projektstart/datenmodell.md) · [Architektur](../../.scratch/remote-control/specs/projektstart/architektur.md) · [Datenflüsse](../../.scratch/remote-control/specs/projektstart/datenfluesse.md)

**Aufträge und Kommunikation im Review**

- Im [Default-Composer](../../.scratch/remote-control/specs/projektstart/bildschirm.md#der-composer-als-eingang) laufen CSV-Export und mobile Suche im selben Projektchat. Die Antwort auf eine Frage bleibt am richtigen Auftrag.
- [Minimap als Hauptorchestrator](../../.scratch/remote-control/specs/projektstart/orchestrator.md) beauftragt Noah. Er führt zwei getrennte Einsätze des Workers „Frontend“. Integration und Prüfung übernimmt ein Worker im dritten Workspace.
- [Als Reporting Root](../../.scratch/remote-control/specs/projektstart/orchestrator.md#was-minimap-als-reporting-root-erhält) erhält Minimap je Kommunikation einen Verweis mit Absender, Ziel und Status. Inhalte erfordern Leserecht. Ergebnisse eigener Aufträge kommen vollständig zurück.
- [Ereignisse und asynchrone Inbox](../../.scratch/remote-control/specs/projektstart/ereignisse.md) verbinden offene Fragen mit dem wartenden Einsatz. Statuswechsel und wiederholte Zustellungen lösen keine Kette von Prompts aus.

**Aktuelle Entscheidung zur Rückfrage**

Bei der [Escape-Frage](../../.scratch/remote-control/specs/projektstart/ereignisse.md#eine-frage-über-nacht) ist Noah als direkter Auftraggeber zuerst zuständig. Er kann antworten oder [dieselbe offene Frage an den Menschen geben](../../.scratch/remote-control/specs/projektstart/bildschirm.md#eine-frage-von-noah). Es bleibt bei [einem wartenden Schritt](../../.scratch/remote-control/specs/projektstart/datenmodell.md#wer-gerade-antworten-darf) und einer verbindlichen Antwort. Persönliche Freigaben bleiben beim Menschen.

**Session-Modell im Review**

- Der [Owner](../../.scratch/remote-control/specs/projektstart/datenmodell.md#owner-teilnehmer-und-zuordnung) steht beim ersten angenommenen Auftrag einer Session fest. Der fortlaufende Projektchat gehört Minimap.
- [Teilnehmer](../../.scratch/remote-control/specs/projektstart/datenmodell.md#ab-wann-zählt-ein-agent-als-teilnehmer) wie Noah erscheinen ab bestätigtem Beitritt zu diesem Chat, auch vor ihrer ersten Nachricht.
- [Neue Zuordnungen](../../.scratch/remote-control/specs/projektstart/datenmodell.md#wann-ist-eine-zuordnung-sinnvoll) sind nur bei Minimap als Owner möglich. Bisherige Zuordnungen bleiben sichtbar und lösbar.
- Die [Hierarchie](../../.scratch/remote-control/specs/projektstart/datenmodell.md#hierarchie-der-agenten) erlaubt mehrere direkte Leitungen über `reports_to`. Mia berichtet fachlich an Noah und organisatorisch an Lea. Beide erhalten dadurch weder Nachrichten noch Zugriff auf Mias Chats.
- [Mia fragt Noah](../../.scratch/remote-control/specs/projektstart/datenfluesse.md#bericht-an-einen-agenten) aus „Mobile Suche“. Fehlt ein Zielchat, schlägt Minimap [„Rückfrage zu Mobile Suche“](../../.scratch/remote-control/specs/projektstart/bildschirm.md#eine-rückfrage-an-noah) vor und startet ihn erst nach Freigabe mit Mias Bericht. Noahs [Antwort](../../.scratch/remote-control/specs/projektstart/datenmodell.md#rückweg-einer-antwort) erscheint bei der Frage, auch wenn am iPhone inzwischen ein anderer Chat offen ist.

Der [Abgleich mit dem Session-Dienst](../../.scratch/remote-control/specs/projektstart/architektur.md#abgleich-mit-pr-30) enthält die [Rückfrage zur Lesesicht](https://github.com/Luis85/Minimap-Fork/pull/30#issuecomment-8281376555), unseren [Hinweis zum Startweg](https://github.com/Luis85/Minimap-Fork/pull/30#issuecomment-8282001375) und die [Bestätigung aus PR 30](https://github.com/Luis85/Minimap-Fork/pull/30#issuecomment-8282154510) zu [PR 32](https://github.com/Luis85/Minimap-Fork/pull/32).

## Tickets

Designentwurf ohne Umsetzungstickets. Die referenzierten Arbeiten an Sessions, Composer und Remote Control bleiben eigenständig.

## Von Hand prüfen

- Nordlicht zuerst am Rechner, dann auf dem iPhone und dort ein zweites Mal öffnen. Einmal täglich Fakten sehen, erst auf Nachfrage die ausführliche Zusammenfassung vom Agenten erhalten.
- Einen Auftrag schreiben, bevor der Überblick vorliegt. Der ruhende Composer hat eine Zeile.
- Einen Minimap-Chat bei Mia öffnen und antworten. Danach die Zuordnung lösen. Der bisherige Owner und der Verlauf bleiben erhalten.
- Im Menü eines Mia-Chats fehlt „An einen Agenten hängen“. Hat der Chat eine alte Ablage bei Noah, lässt sich nur diese lösen. Mia bleibt Owner.
- Noah zu „Mobile Suche“ einladen. Die Teilnehmerliste vor und nach der Bestätigung vergleichen, solange er noch nichts geschrieben hat. Mias zweiten Chat zur Kontrolle öffnen.
- Nur Mias fachliche Leitung von Noah auf Sam ändern. Lea bleibt organisatorisch zuständig. Noah bleibt Teilnehmer seines bisherigen Chats. Sam erhält keinen Zugriff.
- Eine Blockade und danach einen erlaubten Bericht an Noah durchspielen. Ausschließlich der gezielte Bericht wird zugestellt. Lea erhält keine Kopie.
- Noah hat schon zwei andere Chats. Den Vorschlag für die Rückfrage erst abbrechen, dann freigeben. Vor dem Eintreffen der Antwort zum CSV-Chat wechseln und die Verbindung trennen. Die Antwort muss einmal bei Mias Bericht stehen und der CSV-Entwurf erhalten bleiben.
- In der [Rückfrage über Nacht](../../.scratch/remote-control/specs/projektstart/ereignisse.md#eine-frage-über-nacht) beide Wege durchspielen. Erst Noah selbst entscheiden lassen. Beim zweiten Durchgang gibt er die Frage weiter, dann antworten iPhone und Rechner fast gleichzeitig. Entscheidend ist, dass nur eine Antwort gilt und nur der fragende Einsatz fortsetzt.
- Den Integrationsstand nach einer neuen Lieferung prüfen. Die alte Prüfung reicht für die neue Kombination nicht aus.
- Einen PR nur ansehen und anschließend die Variante mit bewusst gewähltem Bezug durchspielen.
- Die Bestätigung nach dem ersten Senden unterbrechen. Wie erkennt man, ob der Chat schon existiert?

## Offen

- Im [Designreview](../../.scratch/remote-control/specs/projektstart/architektur.md#offene-designfragen) sind unter anderem die sichere Zuordnung von Fäden zu Sessions, der Tagesvermerk, der Arbeitsort bei PR-Bezug und die Bindung der Freigabe an den neu gestarteten Noah-Chat zu klären.
- Zu prüfen bleiben die Grenzen der Anbieter, die Befugnisse über mehrere Ebenen und der [Zuständigkeitswechsel in der Inbox](../../.scratch/remote-control/specs/projektstart/architektur.md#weitergabe-einer-fachlichen-frage).
- Die Ausgestaltung des aktiven Composers wird getrennt bearbeitet.
- Die Freigaben für Konzept und Software-Design stehen aus. Keine Umsetzung und keine Übergabe an den Autopiloten.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Textskizzen für den ersten Aufruf, die Rückkehr, ein leeres Projekt, parallele Aufgaben und die Rückfrage an Noah.
- 21 Anforderungen mit sechs Alltagssituationen und 42 Gegenproben.
- Minimap zeigt Fakten sofort. Eine ausführliche Zusammenfassung erstellt ein Agent nur auf ausdrückliche Anfrage.
- Session mit festem Owner nach ADR 0066 und 0067. Beteiligung und lösbare Zuordnung zur Anzeige bleiben davon getrennt.
- Lese- und Schreibwege für Menschen und Agenten mit Rechteprüfung und Wiederaufnahme.
- Ausschließlich Dokumentation und PR-Akte. Anwendung, Schnittstellen und Daten bleiben unverändert.

</details>

## Prüfung

<details>
<summary>Prüfungen des ursprünglichen Entwurfs in PR 28</summary>

- [Prüfungen zum Entwurf](https://github.com/Luis85/Minimap-Fork/pull/28/checks) und lokaler Nachweis in der PR-Beschreibung.
- F41, F42 und F45 bis F48 prüfen die Zuständigkeit des direkten Orchestrators, konkurrierende Antworten, die Fortsetzung des richtigen Einsatzes und die Abgrenzung zu persönlichen Freigaben. Keine Produktabnahme.

</details>

<!-- minimap-pr: pr-feature-mobiler-projektstart-d3745e5 -->

## Kommentare

- 2027-01-01 · Luis85 · Fortgesetzt in der Stufe `design`. Owner, Teilnehmer und nachträgliche Zuordnung im Datenmodell getrennt. [Abgleich zu sessions/105](https://github.com/Luis85/Minimap-Fork/pull/30#issuecomment-8281376555) angefragt. Keine Übergabe an die Umsetzung.
- 2027-01-01 · Luis85 · Neue Zuordnungen auf Chats mit Standard-Owner `minimap` begrenzt. Bestehende Ablagen bleiben sichtbar und lösbar. F21 bis F23 beschreiben die Prüfung im Entwurf.
- 2027-01-01 · Luis85 · Teilnahme ab bestätigtem Beitritt zur konkreten Session festgelegt. F19 und F24 prüfen die Anzeige vor dem ersten Beitrag und nach einem Austritt.
- 2027-01-01 · Luis85 · `reports_to` als Beziehung zwischen Agenten ergänzt. Die Auswirkungen auf bestehende Chats und die Grenzen der Hierarchie stehen in F25 bis F27. [Gerätestart über das Tor bestätigt](https://github.com/Luis85/Minimap-Fork/pull/30#issuecomment-8282154510).
- 2027-01-01 · Luis85 · Mehrere gleichzeitige direkte Berichtslinien je Agent festgelegt. Die Hierarchie dient der Orientierung und löst keine Nachricht oder Rechtevergabe aus. F25 bis F29 decken die Entscheidung ab.
- 2027-01-01 · Luis85 · A13 und F30 bis F32 ergänzt. Ohne festgelegtes Ziel schlägt Minimap einen eigenen Chat mit Noah vor. Erst nach Freigabe startet er mit Mias Bericht. Eine Antwort läuft über die Post zum Bericht zurück. Ein längeres Gespräch gehört in die Inbox.
- 2027-01-01 · Luis85 · A14 bis A20 und F33 bis F44 ergänzt. Minimap führt den Projektchat und erhält Verweise auf die Kommunikation. Worker desselben Profils erhalten getrennte Aufträge und Workspaces. Die Entwürfe für Orchestrierung, Ereignisstrom und asynchrone Inbox bleiben in der Stufe `design`.
- 2027-01-01 · Luis85 · A21, F41 und F45 bis F48 ergänzen die Entscheidung zur Rückfrage. Zuerst antwortet der direkte Orchestrator oder gibt dieselbe Frage an den Menschen weiter. Die Antwort gilt für den wartenden Einsatz. Keine Änderung an der App oder der Stufe.
