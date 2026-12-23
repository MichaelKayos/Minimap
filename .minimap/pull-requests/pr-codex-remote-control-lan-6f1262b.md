---
schema_version: 3
id: "pr-codex-remote-control-lan-6f1262b"
title: "Remote Control: laufende Sessions im lokalen Netz vom Handy aus bedienen"
stage: "in-review"
claim:
  status: "claimed"
  since: "2026-12-22T05:18:12.892Z"
  pending_assignees:
    - "Luis85"
collaborators: []
blocked_by: []
arbeitsstand: null
branch: "codex/remote-control-lan"
base: "main"
worktree: "."
created_at: "2026-12-22T05:18:12.892Z"
updated_at: "2026-12-22T05:39:44.719Z"
github:
  number: 306
  url: "https://github.com/MichaelKayos/Minimap/pull/306"
  node_id: "PR_kwDOWAAyNc8AAAABY7md_w"
  state: "open"
  draft: false
  author: "Luis85"
  assignees: []
  labels:
    - "claimed"
    - "owner:Luis85"
    - "stage:in-review"
  milestone: null
  head_sha: "c47c896b3287a46399e95899780c29d1a2817769"
  head_repository: "MichaelKayos/Minimap"
  cross_repository: false
  maintainer_can_modify: false
  mergeable: "mergeable"
  merge_state: "unstable"
  auto_merge: false
  review_decision: null
  review_requests: []
  reviews: []
  checks:
    passing: 9
    failing: 5
    pending: 7
    skipped: 14
    failing_names:
      - "Probe Entfernen (design-studio)"
      - "Probe Entfernen (system-monitor)"
      - "Probe Entfernen (inbox)"
      - "Probe Entfernen (worktrees)"
      - "Probe Entfernen (pull-requests)"
  additions: 2936
  deletions: 110
  changed_files: 48
  commits: 3
  comments: 0
  closing_issues: []
  created_at: "2026-12-22T05:18:49Z"
  updated_at: "2026-12-22T05:39:41Z"
  closed_at: null
  merged_at: null
  merged_by: null
  synced_at: "2026-12-22T05:39:44.719Z"
---

# Remote Control: laufende Sessions im lokalen Netz vom Handy aus bedienen

`pr-codex-remote-control-lan-6f1262b` · [#306](https://github.com/MichaelKayos/Minimap/pull/306) · Stufe: in-review

## Worum es geht

Eine QR-Kopplung verbindet den Handy-Browser mit den laufenden Sessions aller offenen Umgebungen. Die Arbeit bleibt auf dem Rechner. Der Zugang ist standardmäßig aus und braucht keinen Vermittlungsdienst.

## Tickets

Direkter Nutzerauftrag ohne separates Ticket.

## Änderungen

```text
Titelleiste → Remote Control aktivieren → einmaliger QR-Code
Handy → HTTPS im lokalen Netz → Geräteprüfung → Session der offenen Umgebung
  ├─ Chat → Nachricht, Rückfrage oder Einzelfreigabe
  └─ Session-Terminal → Bildschirm und geprüfte Eingabe
```

- `src/main/adapters/remote-control` übernimmt Kopplung, HTTPS, Netzwerkdiagnose und Änderungsmeldungen.
- `src/main/ipc/routes/remote-control.ts` ordnet der Auswahl die bestehende Session zu. Erweiterte Eingaben werden je Gerät am Rechner freigeschaltet.
- `docs/remote-control.md` beschreibt Einrichtung und Grenzen.

## Prüfung

- Vorher war kein Zugriff auf die gemeinsame Sessionliste am Handy möglich. Jetzt decken 43 fokussierte Tests Kopplung, Widerruf, Sessionwechsel, Terminaleingabe und die Einbindung in den Arbeitsstand ab.
- Die Oberfläche lädt die Texte der Fernsteuerung erst mit ihrem Bedienfeld. Der lokale Einstieg sank von 969.193 auf 961.945 Bytes bei einem Budget von 962.060 Bytes.
- [x] Typprüfung, ESLint der Änderung und 35 Prüfungen der Zeitgeber
- [x] `npm run build` und `npm run budget`
- [ ] `npm run check:fast`
- [ ] `node tests/e2e/run.mjs --affected`
- [x] `npm run quality:change -- --coverage coverage-remote/coverage-final.json` mit der gemessenen Abdeckung der fokussierten Tests. Keine blockierenden Befunde.
- [ ] CI grün auf dem letzten Commit

## Von Hand prüfen

Zwei Geräte im selben WLAN koppeln, Session wechseln, ein Gerät entfernen und den Zugriff am anderen prüfen.

## Offen

Der Test mit einem echten Handy steht aus. Die freiwilligen Entfernungsproben für Inbox, Worktrees, Systemmonitor, Pull Requests und Design Studio waren bereits in #304 rot. Firewall und Zertifikatsvertrauen können den Zugriff einschränken. Minimap ändert keine Firewall-Regeln.

**Rückbau:** Ausschalten beendet den Zugriff. Gesendete Aufträge laufen weiter. Ein Widerruf entfernt gespeicherte Geräteberechtigungen.

<!-- minimap-pr: pr-codex-remote-control-lan-6f1262b -->

## Kommentare
