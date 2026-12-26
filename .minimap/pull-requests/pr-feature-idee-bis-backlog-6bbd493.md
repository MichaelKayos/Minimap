---
schema_version: 3
id: "pr-feature-idee-bis-backlog-6bbd493"
title: "Vom Handy von der Idee zum Backlog, mit Bash in nativen Chats"
stage: "in-development"
claim:
  status: "claimed"
  since: "2026-12-24T20:37:01.593Z"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "feature/idee-bis-backlog"
base: "feature/app-rahmen-als-huelle"
worktree: ".claude/worktrees/feature-idee-bis-backlog"
created_at: "2026-12-24T20:37:01.593Z"
updated_at: "2026-12-26T01:26:13.256Z"
github:
  number: 372
  url: "https://github.com/MichaelKayos/Minimap/pull/372"
  node_id: "PR_kwDOWAAyNc8AAAABZ7kN5w"
  state: "open"
  draft: true
  author: "Luis85"
  assignees:
    - "Luis85"
  labels:
    - "claimed"
    - "stage:in-development"
  milestone: null
  head_sha: "4009281914f8f64fe00d7f53ce8a17804157e683"
  head_repository: "MichaelKayos/Minimap"
  cross_repository: false
  maintainer_can_modify: false
  mergeable: "mergeable"
  merge_state: "clean"
  auto_merge: false
  review_decision: null
  review_requests: []
  reviews: []
  checks:
    passing: 10
    failing: 0
    pending: 0
    skipped: 11
    failing_names: []
  additions: 28131
  deletions: 3359
  changed_files: 591
  commits: 100
  comments: 0
  closing_issues: []
  created_at: "2026-12-24T20:39:29Z"
  updated_at: "2026-12-26T01:26:12Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-26T01:26:13.256Z"
---

# Vom Handy von der Idee zum Backlog, mit Bash in nativen Chats

`pr-feature-idee-bis-backlog-6bbd493` · [#372](https://github.com/MichaelKayos/Minimap/pull/372) · Stufe: in-development

## Worum es geht

**Was:** Die Handyseite öffnet mit den Chats und einem Eingabefeld darunter. Aus jedem Chat lässt sich abzweigen, neben „Senden“ und an jeder Antwort. So wächst ein Gespräch in mehrere Richtungen; eine Mindmap zeigt sie. Ausgewählte Zweige werden zu einem Konzept, daraus ein Entwurf und ein Draft-PR, und das Backlog zeigt den Fortschritt. Das Backlog beruht auf Git: Es liest die Pull Requests aus allen Branches, GitHub ergänzt CI, Reviews und Nummer. Jeder Pull Request hat einen Knopf in seine Session, und jede Session nennt ihren Pull Request. Was auf eine Antwort wartet, steht an den Reitern, von jeder Ansicht aus. Dazu dürfen native Chats, auch vom Handy begonnene, Befehle im Terminal ausführen, mit Rückfrage vor jedem neuen Befehl, der nicht nur liest, oder, wenn man es wählt, ganz ohne („Alles erlauben“). Der Chat am Handy zeigt, was der Agent gerade tut, und lässt beim Tippen den Verlauf im Blick. Er nimmt Bilder und Dateien an, zeigt den belegten Kontext und lässt sich mit seinen Zweigen archivieren.

**Nutzen:** Heute braucht der Weg von der Idee zum Pull Request den Rechner, und ein neuer Chat kann ohne Umstellen nur lesen. Danach beginnt beides unterwegs mit einem Satz.

**Outcome:** Annahme: Ideen landen am selben Tag als Draft-PR im Backlog, statt auf den nächsten Platz am Rechner zu warten.

```mermaid
flowchart LR
  H[Chat am Handy] --> Z1[Zweig]
  H --> Z2[Zweig]
  Z1 --> K[Konzept]
  Z2 --> K
  K --> C[Draft-PR] --> D[Autopilot baut] --> E[Backlog zeigt Fortschritt]
```

**Vorhaben:** Von unterwegs weiterarbeiten

## Tickets

- `.scratch/remote-control/issues/14-clickdummy-idee-bis-backlog.md` · Entwurf angenommen, Design-Review eingearbeitet
- `.scratch/remote-control/issues/16-bash-in-nativen-chats.md` · in der Prüfspalte
- `.scratch/remote-control/issues/17-composer-am-unteren-rand.md` · in der Prüfspalte
- `.scratch/remote-control/issues/18-zurueck-und-neuladen.md` · in der Prüfspalte
- `.scratch/remote-control/issues/19-backlog-nach-geschehen.md` · in der Prüfspalte
- `.scratch/remote-control/issues/20-idee-beginnt-gespraech.md` · in der Prüfspalte
- `.scratch/remote-control/issues/21-fragen-und-entwurf.md` · in der Prüfspalte
- `.scratch/remote-control/issues/22-draft-pr-anlegen.md` · in der Prüfspalte
- `.scratch/remote-control/issues/23-an-autopilot-geben.md` · in der Prüfspalte
- `.scratch/remote-control/issues/24-autopilot-findet-draft-pr.md` · in der Prüfspalte
- `.scratch/remote-control/issues/25-frage-des-autopiloten.md` · in der Prüfspalte
- `.scratch/remote-control/issues/26-backlog-leer-nach-neustart.md` · in der Prüfspalte
- `.scratch/remote-control/issues/27-alles-erlauben.md` · in der Prüfspalte
- `.scratch/remote-control/issues/28-chat-am-handy-politur.md` · in der Prüfspalte
- `.scratch/remote-control/issues/29-hauptchat.md` · in der Prüfspalte
- `.scratch/remote-control/issues/30-arbeitsordner-und-pr-session.md` · in der Prüfspalte
- `.scratch/remote-control/issues/31-backlog-abgleichen.md` · in der Prüfspalte
- `.scratch/remote-control/issues/32-backlog-aus-allen-branches.md` · in der Prüfspalte
- `.scratch/remote-control/issues/33-abgleichen-erst-git-dann-github.md` · in der Prüfspalte
- `.scratch/remote-control/issues/34-branches-ohne-pull-request.md` · in der Prüfspalte
- `.scratch/remote-control/issues/35-was-dich-braucht-ueberall-sehen.md` · in der Prüfspalte
- `.scratch/remote-control/issues/36-vom-stand-zur-arbeit-am-pull-request.md` · in der Prüfspalte
- `.scratch/remote-control/issues/37-ein-projekt-und-ein-weg-zurueck.md` · in der Prüfspalte
- `.scratch/remote-control/issues/38-hauptchat-und-abzweigung-verbinden.md` · in der Prüfspalte
- `.scratch/remote-control/issues/39-kopf-am-iphone-ganz-sichtbar.md` · in der Prüfspalte
- `.scratch/remote-control/issues/40-benachrichtigung-fuehrt-ans-ziel.md` · in der Prüfspalte
- `.scratch/remote-control/issues/41-session-am-pull-request-mit-vorhandenem-branch.md` · in der Prüfspalte
- `.scratch/remote-control/issues/42-backlog-nach-dem-was-dich-braucht.md` · in der Prüfspalte
- `.scratch/remote-control/issues/43-hauptchat-am-rechner.md` · in der Prüfspalte
- `.scratch/remote-control/issues/44-freigabe-in-einer-zeile.md` · in der Prüfspalte
- `.scratch/remote-control/issues/45-vorgaben-fuer-neue-chats.md` · in der Prüfspalte
- `.scratch/remote-control/issues/46-session-nach-abriss-oeffnen.md` · in der Prüfspalte
- `.scratch/remote-control/issues/47-aufbau-wie-ios-app.md` · in der Prüfspalte
- `.scratch/remote-control/issues/48-backlog-filtern-und-sortieren.md` · in der Prüfspalte
- `.scratch/remote-control/issues/49-neue-session-und-neue-idee.md` · in der Prüfspalte
- `.scratch/remote-control/issues/50-titelleiste-am-rand.md` · in der Prüfspalte
- `.scratch/remote-control/issues/51-bilder-vom-handy.md` · in der Prüfspalte
- `.scratch/remote-control/issues/52-eingabefeld-auf-jeder-seite.md` · in der Prüfspalte
- `.scratch/remote-control/issues/53-speicher-bei-grossen-transkripten.md` · in der Prüfspalte
- `.scratch/remote-control/issues/54-versand-bei-abriss.md` · in der Prüfspalte
- `.scratch/remote-control/issues/55-chat-nach-abriss-fortsetzen.md` · in der Prüfspalte
- `.scratch/remote-control/issues/56-freigaben-ohne-springen.md` · in der Prüfspalte
- `.scratch/remote-control/issues/57-erlaubnisse-die-halten.md` · in der Prüfspalte
- `.scratch/remote-control/issues/58-schnell-und-ohne-flackern.md` · gebaut, drei Kriterien offen
- `.scratch/remote-control/issues/59-handyseite-politur.md` · teilweise gebaut, deine Auswahl steht aus
- `.scratch/remote-control/issues/60-hauptchat-leeren-und-kontext.md` · in der Prüfspalte
- `.scratch/remote-control/issues/61-abmelden-am-rechner.md` · neu, nicht gebaut
- `.scratch/remote-control/issues/62-unbestaetigt-nach-neuladen.md` · neu, nicht gebaut
- `.scratch/remote-control/issues/63-rechner-wach-halten.md` · neu, wartet auf deine Entscheidung
- `.scratch/remote-control/issues/64-nachricht-nach-dem-lauf.md` · neu, wartet auf deine Entscheidung
- `.scratch/remote-control/issues/65-beendete-gespraeche-lesen.md` · neu, wartet auf deine Entscheidung
- `.scratch/remote-control/issues/66-lesende-befehle.md` · in der Prüfspalte
- `.scratch/remote-control/issues/67-gespraechsbaum.md` · in der Prüfspalte
- `.scratch/remote-control/issues/68-zusammenfuehren.md` · in der Prüfspalte
- `.scratch/remote-control/issues/69-chats-eine-ansicht.md` · in der Prüfspalte
- `.scratch/remote-control/issues/70-abzweigen-im-chat.md` · in der Prüfspalte
- `.scratch/remote-control/issues/71-mindmap.md` · in der Prüfspalte
- `.scratch/remote-control/issues/72-baum-am-rechner.md` · in der Prüfspalte

## Von Hand prüfen

- Einen Chat beginnen, mit „Abzweigen“ zwei Zweige anlegen, einen davon an einer früheren Antwort; in der Mindmap beide wählen und zusammenführen
- An einem Pull Request ohne Worktree „Session starten“ wählen; danach steht dort „Zur Session“
- Im Backlog „Abgleichen“ wählen; auch in einem Projekt ohne GitHub stehen danach gepushte Pull Requests anderer Rechner da
- Vom Handy einen Chat beginnen, einen Befehl erlauben und „Für diese Session erlauben“ wählen
- „Alles erlauben“ wählen, den Agenten arbeiten lassen und am Eingabefeld auf „Erst fragen“ zurückstellen
- Mehrere Freigaben nacheinander beantworten: Der untere Rand springt nicht; am Pfeil lässt sich der Lauf unterbrechen
- Ein Bildschirmfoto am iPhone einfügen; oben rechts den Kontext antippen und den Chat mit seinen Zweigen archivieren
- Eine Idee beschreiben, klären, als Draft-PR anlegen und übergeben; auf dem zweiten Rechner dieselbe Fassung mit eingeschaltetem Autopiloten
- Eine Frage des Autopiloten am Handy beantworten und „Weiter mit Autopilot“ wählen
- Eine wartende Anfrage beantworten und mit „Nächste“ weitergehen, auch zwischen den Chats zweier Projekte
- An einem Pull Request mit roten Prüfungen über „Prüfungen“ eine Session beginnen: Der Vorschlag steht im Eingabefeld
- Am iPhone in Safari: Text tippen, senden und die Tastatur schließen; Kopf und Verlauf bleiben im Bild

## Offen

- `git status` und `git log` laufen ohne Rückfrage und können ein Programm aus den Git-Einstellungen starten (Ticket 66, angenommenes Restrisiko)
- Die Handyseite hat kein helles Design und folgt der großen iOS-Schrift nicht
- „Abmelden“ am Handy lässt den Eintrag am Rechner stehen (Ticket 61)
- Anlegen, Übergabe und Anspruch sind gegen ein nachgestelltes GitHub geprüft, noch nicht gegen das echte
- Nach einem Squash-Merge erkennt Git einen Pull Request nicht als erledigt; dann muss es der Datensatz auf main oder GitHub sagen
- Das Backlog holt nur vom Git-Server `origin`
- Draft-PRs aus Projekten mit Git-Hooks oder Signaturpflicht gehen nur am Rechner
- Der Dialog „Autopilot“ am Rechner zeigt übergebene Pull Requests noch nicht
- Fällt ein Autopilot-Rechner dauerhaft aus, löst man seinen Anspruch von Hand auf GitHub (Anleitung in `docs/remote-control.md`)
- Tastatur in Safari und VoiceOver sind nur nach Doku gebaut, nicht am Gerät geprüft
- `quality:change` lief nicht; Komplexität und CRAP misst erst der volle Lauf
- Der Skill `ready-for-orchestrator` setzt weiter das Label `autopilot`, das jetzt die Übergabe bedeutet

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Entscheidungen 1 bis 79 in `.scratch/remote-control/specs/idee-bis-pr.md`; ADR 0053, 0054 und 0055

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [ ] `npm run check:fast`
- [x] `Entwurf grün` für `4009281914` ([Lauf 51875529858](https://github.com/MichaelKayos/Minimap/actions/runs/51875529858)), mit den betroffenen E2E-Tests
- [ ] `npm run quality:change`
- [ ] `CI grün` auf dem letzten Commit
- [ ] Regeln aus `DEFINITION_OF_DONE.md` erfüllt oder unter „Offen“ begründet

</details>

🤖 Generated with [Claude Code](https://claude.com/claude-code)

<!-- minimap-pr: pr-feature-idee-bis-backlog-6bbd493 -->

## Kommentare
