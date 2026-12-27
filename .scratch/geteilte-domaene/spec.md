---
title: "Geteilte Domänenlogik"
description: "Die reinen Entscheidungen, Modelle und Schemas unter src/shared, die Hauptprozess und Oberfläche teilen, erfasst als Karte."
epic: "software-design"
---

# Geteilte Domänenlogik

Teil des Epics „Software Design“. Der Baustein ist der Ort der Entscheidungen (ADR 0015): reine Funktionen ohne Node, Electron und DOM, die Fakten nehmen und eine Entscheidung zurückgeben, dazu die Modelle und Valibot-Schemas der Fachbereiche und der Sprachkatalog. Hauptprozess und Oberfläche importieren dieselben Module.

## Umfang

- `src/shared/` ohne `contract/`: die Fachordner `workflow/` (Board, Tickets, Vorlagen, Prüfen und Abnehmen), `workflows/` (BPMN-Abläufe und ihre Engine), `git/` (Worktrees, Git-Leiste, Prüf-Diffs), `autopilot/`, `studio/`, `agent-inbox/`, `canvas/`, `setup/`, `rename/`, `system-monitor/`, `environment/`, `explorer/`.
- `src/shared/i18n/`: der Katalog `de/` und `en/`, `index.ts` und die Sprache des Prozesses `current.ts`.
- `src/shared/util/`: Helfer ohne Fachbezug (`follow`, `collect`, `lenient`, `as-object`, `timing` …).
- Die losen Dateien in `src/shared/`, soweit nicht Agenten-Anbindung: Marken (`brands.ts`), Ergebnisse (`failure.ts`, `file-problem.ts`), Textform (`text-shape.ts`, `frontmatter.ts`), Befehls-Register (`commands.ts` und die `*-menu-commands.ts`, `key-*.ts`), Einstellungen (`settings.ts`), Pfade (`path-containment.ts`), Explorer, Browser und Studio-Gäste (`browser*.ts`), Ribbon und Rahmen.

## Abgrenzung

- **Vertrag und IPC** (`vertrag-und-ipc`): `src/shared/contract/`, der Router und der Transport. Der Vertrag bindet Schemas aus diesem Baustein ein; `ipcError`, `remoteFailure` und `failureFrom` in `failure.ts` gehören zum Weg über IPC, der Typ `Failure` und `FailureKind` hierher.
- **Agenten-Anbindung** (`agenten-anbindung`): `src/shared/claude`, `claude-data`, `sessions`, `terminal` und die losen Dateien zu Sessions und Anbietern (`session*.ts`, `terminal*.ts`, `screen-settle.ts`, `agent-provider.ts`, `provider-*.ts`, `claude-check.ts`, `new-session.ts`, `host.ts`).
- **Kern, Ports und Adapter** (`kern-und-ports`): die Funktionsordner unter `src/main/`, die diese Entscheidungen mit Fakten füttern und ausführen.
- **Oberflächen-Architektur** (`oberflaechen-architektur`): die reinen Module der Oberfläche. Was nur die Oberfläche anzeigt oder anbietet, bleibt dort (Ordnerregel in `docs/architecture.md`).
- **Daten und Persistenz** (`daten-und-persistenz`): wo und wie Dateien liegen und geschrieben werden. Hier nur das Lesen von Text zu Werten (Schemas, `lenient`, `parsedJson`).
- **Testarchitektur** (`testarchitektur`): fallow, ESLint und die Lint-Tests als Werkzeuge; hier nur, was sie für `src/shared` prüfen.

## Pläne

- [Karte des Bausteins](specs/karte.md)

Verwandt: [ADR 0015 Hauptprozess als dünne Schicht](../../docs/adr/0015-hauptprozess-als-duenne-schicht.md), [ADR 0005 Eigener Katalog](../../docs/adr/0005-eigener-katalog-statt-vue-i18n.md), [ADR 0002](../../docs/adr/0002-valibot-fuer-den-ipc-vertrag.md) und [ADR 0014](../../docs/adr/0014-ausgaben-und-ereignisse-als-schemas.md) (Schemas), [ADR 0016 Git nur für Worktrees](../../docs/adr/0016-git-nur-fuer-worktrees.md), [ADR 0021 Git-Aktionen in Workflows](../../docs/adr/0021-git-aktionen-in-workflows.md); Rezepte [Feld am Ticket](../../docs/howto/feld-am-ticket.md), [Gespeicherte Einstellung](../../docs/howto/gespeicherte-einstellung.md), [Menübefehl mit Kürzel](../../docs/howto/menuebefehl-mit-kuerzel.md), [Kürzel in der Übersicht](../../docs/howto/kuerzel-in-der-uebersicht.md), [Beobachtetes Ding](../../docs/howto/beobachtetes-ding.md).

## Wie man hier eine Verbesserungs-Session startet

Zuerst die [Karte](specs/karte.md) lesen, vor allem „Regeln und Leitplanken“ und „Schulden und Reibung“, dazu die Abschnitte „Was wohin gehört“ und „Fehler und Ergebnisse“ in `docs/architecture.md`. Dann ein Ticket unter `issues/` wählen; sie sind nach Nutzen geordnet, und jedes passt in eine Session. Vor dem Wechsel in die Prüfspalte gelten `npm run check` (mit der Untergrenze der Abdeckung für `src/shared/**`) und `npm run quality:change`. Was PR #49 (gemergt in 94b02eb4a) in `src/shared` umgebaut hat, steht in der Karte unter „Was PR #49 gebracht hat“.
