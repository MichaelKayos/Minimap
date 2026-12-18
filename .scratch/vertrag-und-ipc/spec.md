---
title: "Vertrag und IPC"
description: "Der Vertrag zwischen Oberfläche und Hauptprozess: Schemas, Router und Routen, Preload, Client und Fehler über IPC, erfasst als Karte."
epic: "software-design"
---

# Vertrag und IPC

Teil des Epics „Software Design“. Der Baustein ist die eine Leitung zwischen Oberfläche und Hauptprozess: Jede Anfrage, Nachricht und jedes Ereignis steht als Valibot-Schema im Vertrag, der Router prüft Absender und Eingabe, die Routen reichen an die Funktionen des Hauptprozesses weiter, und die Oberfläche bekommt aus demselben Vertrag ihr typisiertes `window.minimap`.

## Umfang

- `src/shared/contract/`: der Vertrag je Bereich, die Bausteine (`define.ts`), der Client (`client.ts`, `by-key.ts`, `leave.ts`, `follow-value.ts`).
- `src/main/ipc/`: der Router (`router.ts`), die Prüfung des Absenders (`sender.ts`), die Routen je Bereich (`routes/`, gesammelt in `routes/all.ts`).
- `src/preload/`: `window.minimap` aus `createApi` und dem Electron-Transport.
- Der Client in der Oberfläche: `src/renderer/src/app/api.ts` (einziger Zugriff auf `window.minimap`) und `src/renderer/src/errors/readable-error.ts`.
- Fehler über IPC: `ipcError`, `remoteFailure`, `failureFrom` in `src/shared/failure.ts`.
- Ereignisse vom Hauptprozess zur Oberfläche: `publish` und `broadcaster` in `src/main/page/publish.ts`, die Prüfung des Ausgangs in `src/main/page/outgoing.ts`.

## Abgrenzung

- **Prozesse und Zusammenbau** (`prozesse-und-zusammenbau`): legt Router und Routen in `src/main/app/compose.ts` an und besitzt `src/main/page/` (Bereich je Fenster, `WindowPart`). Hier zählt aus `page/` nur der Weg der Ereignisse (`publish.ts`, `outgoing.ts`).
- **Kern, Ports und Adapter** (`kern-und-ports`): die Funktionen, an die die Routen weiterreichen, und der Port `Page` (`src/main/ports/page.ts`).
- **Agenten-Anbindung** (`agenten-anbindung`): Sessions, Terminals, Provider; hier nur ihre Einträge im Vertrag und ihre Routen.
- **Oberflächen-Architektur** (`oberflaechen-architektur`): Stores und Komponenten, die `api` rufen; hier nur der Zugang und die Regel `componentApi`.
- **Geteilte Domänenlogik** (`geteilte-domaene`): `src/shared` ohne `contract`; Schemas, die der Vertrag von dort einbindet, gehören fachlich dorthin.
- **Testarchitektur** (`testarchitektur`): Fake-Transport, Route-Harness, Lint-Tests als Werkzeuge; hier nur, was sie für den Vertrag prüfen.

## Pläne

- [Karte des Bausteins](specs/karte.md)

Verwandt: [ADR 0002](../../docs/adr/0002-valibot-fuer-den-ipc-vertrag.md), [ADR 0014](../../docs/adr/0014-ausgaben-und-ereignisse-als-schemas.md), [ADR 0015](../../docs/adr/0015-hauptprozess-als-duenne-schicht.md), [ADR 0024 Ein Vertrag über jede Verbindung](../../docs/adr/0024-ein-vertrag-ueber-jede-verbindung-kein-daemon.md); Rezepte [Anfrage oder Ereignis](../../docs/howto/anfrage-oder-ereignis.md) und [Beobachtetes Ding](../../docs/howto/beobachtetes-ding.md); Regeln und Fallen in `src/shared/contract/CLAUDE.md`.

## Wie man hier eine Verbesserungs-Session startet

Zuerst die [Karte](specs/karte.md) lesen, vor allem „Regeln und Leitplanken“ und „Schulden und Reibung“, dazu `src/shared/contract/CLAUDE.md`. Dann ein Ticket unter `issues/` wählen; die Tickets sind nach Nutzen geordnet, und jedes passt in eine Session. Vor dem Wechsel in die Prüfspalte gelten `npm run check` und `npm run quality:change`; ändert sich der Vertrag, laufen zusätzlich die E2E-Fälle des Diffs (`node tests/e2e/run.mjs --affected`), weil nur sie Abweichungen der Ergebnisse im gebauten Programm sehen. PR #49 ist gemergt (94b02eb4a); was er am Baustein geändert hat, steht unter „Was PR #49 gebracht hat“ in der Karte.
