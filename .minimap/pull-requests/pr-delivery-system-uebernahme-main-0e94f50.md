---
schema_version: 3
id: "pr-delivery-system-uebernahme-main-0e94f50"
title: "Delivery System 1.4: gemeinsame Version für Regeln, Skills, Rollen und Team-Kanal"
stage: "in-review"
assignees: []
collaborators: []
claim:
  status: "open"
  since: null
blocked_by: []
arbeitsstand: null
branch: "delivery-system/uebernahme-main"
base: "main"
worktree: null
created_at: "2027-01-01T18:34:17.995Z"
updated_at: "2027-01-01T18:34:17.995Z"
github: null
---

# Delivery System 1.4: gemeinsame Version für Regeln, Skills, Rollen und Team-Kanal

`pr-delivery-system-uebernahme-main-0e94f50` · noch nicht auf GitHub · Stufe: in-review

## Worum es geht

**Was:** Die Regeln, Skills, Rollen und Vorlagen, mit denen Menschen und Agenten hier liefern, bekommen eine gemeinsame Version und einen eigenen Bereich im Backlog. Der Kanal, über den das Team redet, weckt nur noch bei Bedarf, lässt sich anhalten und erzeugt ein Dashboard.

**Nutzen:** Man sieht, mit welcher Version ein Team arbeitet, was auf einen wartet und wer woran sitzt. Nachrichten und Dokumente gehen auch bei gleichzeitigem Schreiben und abgerissener Verbindung nicht verloren.

**Outcome:** Ein neues Team startet mit den Rollen, die sich im Dezember bewährt haben, und jede Änderung daran hat eine Nummer und einen Hinweis zum Umstieg.

```mermaid
flowchart LR
  N[Nutzer] <--> I[Inbox]
  I <--> K[Kanal über Git]
  K <--> T[Rollen: Delivery, Produkt, Architektur, Umsetzung]
  K --> D[Dashboard]
  V[Delivery System, eine Version] --> T
```

**Vorhaben:** neben der Roadmap

## Tickets

Gebaut, in der Prüfspalte: `.scratch/delivery-system/issues/` 01, 02, 03, 06, 12, 21, 23, 24, 32, 33, 34, 35. Die übrigen Tickets des Bereichs sind Planung und hier nicht gebaut.

## Von Hand prüfen

- `.minimap/delivery-system.md` lesen: Was gehört dazu, wie entsteht eine neue Version?
- In einem Klon, der am Kanal angemeldet ist: `node .claude/skills/session-channel/dashboard.mjs --aus artifacts/dashboard/index.html`

## Offen

- Mit echten Sessions sind ein frisch aufgesetztes Team und die Rolle Integration Manager nicht erprobt (Ticket 05).
- macOS ist nicht geprüft.
- Pläne für die Factory am Backlog und den Kanal in der Inbox liegen bei, gebaut ist davon in der App nichts.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- `src/` und die Abhängigkeiten sind unverändert. Code liegt nur in `.claude/skills/session-channel/` und `.claude/skills/product-team/`.
- Zwei Konflikte mit `main`, beide im Kanal-Befehl und seinem Test: `main` trug die Behebungen aus #372, die aus diesem Stand stammen. Es gilt die Fassung hier, sie enthält alle drei.
- `docs/wertstrom/skills.md`: Zahl der Skills berichtigt.
- Zusammengeführt aus den Entwürfen 5 bis 8, 12, 16 bis 20 und 22 bis 24 im Fork, jeder mit Code dort unabhängig geprüft.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] 112 Tests beider Skills, Typprüfung, `quality:change`, ESLint, Regeltests, Format
- [x] oxlint über alles, einzeln mit einem Thread; im gemeinsamen Lauf reichte hier der Speicher nicht
- [x] 2457 Tests, die Doku, Skills und Tickets lesen. Drei Fälle in `serve-core.checks.test.ts` sind in dieser Umgebung rot, auf dem unveränderten `main` genauso
- [x] Gleichzeitiges Schreiben am Kanal unter Windows, Belastungslauf alt gegen neu
- [ ] Volle CI auf dem letzten Commit
- [ ] Unabhängige Prüfung der Zusammenführung

</details>

## Kommentare
