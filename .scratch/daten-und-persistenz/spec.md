---
title: "Daten und Persistenz"
description: "Was Minimap wo speichert und liest: App-Daten, Einstellungen, Dateien im Projekt, Claude-Daten, Dateiwächter, Formate und Schreibregeln, erfasst als Karte."
epic: "software-design"
---

# Daten und Persistenz

Teil des Epics „Software Design“. Der Baustein beantwortet, wo ein Stand liegt und wie er dorthin kommt: die Dateien der App im Nutzerdatenordner (`AppData`, `APP_FILES`), die Einstellungen (`SETTINGS`), die Dateien im Projekt (`.scratch/`, `.minimap/`) über den Datei-Port, die Daten von Claude Code (nur lesen), die Dateiwächter (`FileWatcher`, `follow`) und die Regeln dafür: atomar schreiben, mit Schema lesen, eine neuere Fassung nicht überschreiben.

## Umfang

- App-Daten: Port `src/main/ports/app-data.ts` (`APP_FILES`, `AppData`), Adapter `src/main/adapters/app-data/index.ts` und `json-file.ts`, die Ordner der App `src/main/host/app-files.ts`; die Module, die je eine Datei aus `APP_FILES` führen (Stores unter `src/main/*/…-store.ts` und Verwandte), nur in ihrer Speicherseite.
- Einstellungen: `src/shared/settings.ts` (`SETTINGS`), `src/main/settings/`.
- Dateien im Projekt: Port `src/main/ports/environment-files.ts`, Adapter `src/main/adapters/node-files/`; Lesen und Schreiben des Boards (`src/main/workflow/read.ts`, `write-*.ts`), die geteilte Konfiguration `.minimap/workflow.json` (`src/main/workflow/repo-config.ts`, `src/shared/workflow/repo-config.ts`) und die lokale (`src/main/workflow/config-store.ts`).
- Claude-Daten (nur lesen): Port `src/main/ports/claude-data.ts`, Adapter `src/main/adapters/claude-data/`.
- Dateiwächter: Port `src/main/ports/file-watcher.ts`, Adapter `src/main/adapters/chokidar/`, `src/shared/util/follow.ts`.
- Session-Speicher in Erprobung: `src/main/ports/session-storage.ts`, `src/main/adapters/sqlite/`, `src/main/app/session-migration.ts`, `src/main/app/qualify-session-storage.ts`.
- Lesen mit Schema: `src/shared/util/lenient.ts`, `src/shared/util/as-object.ts`, `src/shared/text-shape.ts` (`stripBom`).

## Abgrenzung

- **Prozesse und Zusammenbau** (`prozesse-und-zusammenbau`): legt `AppFiles`, `AppData`, Einstellungen und den einen Dateiwächter in `src/main/app/compose.ts` und `host-parts.ts` an; das Protokoll (`src/main/diagnostics/logger.ts`) gehört dorthin.
- **Kern, Ports und Adapter** (`kern-und-ports`): Ports und Adapter als Muster und die Fachlogik der Domänenmodule. Hier zählt nur, was ein Port oder Modul speichert und liest.
- **Agenten-Anbindung** (`agenten-anbindung`): was Sessions, Inbox und Provider mit den Claude-Daten und ihren Dateien tun. Hier nur Format, Ort und Leseregel.
- **Vertrag und IPC** (`vertrag-und-ipc`): wie gespeicherte Daten zur Oberfläche kommen (`settings.changed`, Ereignisse).
- **Oberflächen-Architektur** (`oberflaechen-architektur`): der Store der Einstellungen in der Oberfläche; hier nur die Regel „kein `localStorage`“.
- **Geteilte Domänenlogik** (`geteilte-domaene`): die Schemas der Dateien in `src/shared` (etwa `src/shared/workflow/config.ts`) als Fachlogik.
- **Testarchitektur** (`testarchitektur`): Konformitätssuiten und Fakes als Werkzeug; hier nur, was sie für die Speicherung beweisen.

## Pläne

- [Karte des Bausteins](specs/karte.md)

Verwandt: [ADR 0002](../../docs/adr/0002-valibot-fuer-den-ipc-vertrag.md), [ADR 0014](../../docs/adr/0014-ausgaben-und-ereignisse-als-schemas.md), [ADR 0020 Agent-Provider](../../docs/adr/0020-agent-provider.md) (SQLite-Probe); Rezepte [Gespeicherte Einstellung](../../docs/howto/gespeicherte-einstellung.md), [Beobachtetes Ding](../../docs/howto/beobachtetes-ding.md), [Port mit Adapter](../../docs/howto/port-mit-adapter.md), [Session-Migration](../../docs/howto/session-migration.md); `docs/architecture.md`, Abschnitt „Fehler und Ergebnisse“.

## Wie man hier eine Verbesserungs-Session startet

Zuerst die [Karte](specs/karte.md) lesen, vor allem „Regeln und Leitplanken“ und „Schulden und Reibung“. Dann ein Ticket unter `issues/` wählen; sie sind nach Nutzen geordnet, und jedes passt in eine Session. Wer ein Format oder einen Schlüssel ändert, liest vorher eine Datei des heutigen Stands im Test ein und beweist, dass sie unverändert gelesen wird. Vor dem Wechsel in die Prüfspalte gelten `npm run check` und `npm run quality:change`; was PR #49 (gemergt) in diesem Baustein geändert hat, steht im gleichnamigen Abschnitt der Karte.
