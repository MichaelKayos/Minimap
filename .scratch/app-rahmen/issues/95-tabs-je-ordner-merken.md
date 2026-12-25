---
stage: verify
references:
  - .scratch/app-rahmen/specs/tabs.md
  - docs/adr/0049-tabs-im-hauptbereich.md
---

# 95: Tabs je Ordner merken

**What to build:** Minimap merkt sich je Ordner alle Tabs mit Reihenfolge, vorderem Tab, Inhalt und Anordnung und stellt sie nach dem Neustart wieder her, ohne etwas zu starten. Ein alter Eintrag in `layouts.json` liest sich als ein unbenannter Workspace-Tab.

**Type:** task

**Blocked by:** 93, 94

**Status:** ready-for-agent

## Ausgangslage

Plan: Entscheidungen 7, 17. Heute `layouts.json` (`src/main/windows/layout-store.ts`, Vertrag `src/shared/contract/stored-layout.ts`, Renderer `stores/layout-memory.ts`), gedrosselt 500 ms, atomar über `AppData`. Neuer versionierter Eintrag mit Valibot-Schema; ungültige Teile fallen auf Vorgaben zurück. Gespeicherte Workspace-Tabs verweisen auf ihre ID in `workspace-library.json`, statt die Anordnung doppelt zu halten.

## Abnahmekriterien

- [x] Nach dem Neustart stehen dieselben Tabs in derselben Reihenfolge, derselbe vordere Tab, je Workspace-Tab dieselbe Anordnung und dasselbe aktive Feld
  - Prüfung: standard · E2E mit Neustart · manual
- [ ] Nichts startet: keine Session, keine Shell; beendete Sessions stehen als Leseansicht; Fehlendes fällt weg, ein leerer Tab mit
  - Prüfung: standard · Unit-Test des Auflösens, E2E · manual
- [x] Ein alter `layouts.json`-Eintrag (Version 1, mit `durable` und `fixed`) lädt als ein unbenannter Workspace-Tab; ein kaputter oder unbekannter Eintrag wird ohne Meldung ignoriert; eine ältere App-Version liest den neuen Stand ohne Absturz
  - Prüfung: review · Unit-Tests des Vertrags mit Altdaten und Rückweg · manual
- [x] Mit zwei Fenstern eines Ordners gilt der Stand des zuletzt geschlossenen; Schreibfehler behalten den letzten gültigen Stand (wie app-rahmen/55)
  - Prüfung: review · Unit-Test mit falschem `AppData` · manual
- [x] `npm run check:fast`, betroffene E2E und `npm run quality:change` grün; CI grün
  - Prüfung: standard · CI grün auf dem Commit · manual

## Comments
- 2026-12-20: Übergabe an den Autopilot.
- 2026-12-22: Gebaut in Welle 4 (0ed7e11a5, a8caf0b05, 04e3c5229, 4effd98b5), Prüfung am Ende. Eintrag `version: 2` je Ordner in `layouts.json` (Vertrag `src/shared/contract/stored-tabs.ts`), Dateiversion 1 bleibt; gespeicherte Workspace-Tabs nur mit ihrer ID (fehlt sie, fällt der Tab weg); daneben `root`/`active` des zuletzt genutzten unbenannten Workspace-Tabs für ältere Versionen. Alter Eintrag: Raster im losen Tab vorn, dahinter ein unbenannter Workspace-Tab, dazu der zuletzt aktive gespeicherte Workspace (löst den Hinweis aus 93). Ein Tab, dessen Inhalt ganz wegfiel, fällt mit (Plan, Entscheidung 7); ein absichtlich leerer Tab bleibt. Gemerkte Seiten werden beim Laden nicht auf Existenz geprüft. E2E mit Neustart in `06/anordnung-behalten`, lokal nicht gelaufen.
- 2026-12-23: In die Prüfspalte. Gesamtstand 2026-12-23: CI grün auf f58974b25 (Prüfungen 51191213128: Unit-Tests mit Coverage, fallow, ESLint, Typprüfung, Linux-E2E der betroffenen Specs, Probe Entfernen für alle neun Erweiterungen); `npm run quality:change` gegen main ohne neuen Befund; lokal je Welle die Unit-Tests der berührten Ordner und eingeschränkte Typprüfung (der volle `check:fast` passt nicht in den Speicher dieses Rechners), E2E lokal für Job 02, 06, 08, 11. Drei Reviews (Spezifikation, Zusammenspiel, Standards) mit Befunden P0/P1 behoben. Offen: Gemerkte Seiten werden beim Laden nicht auf Existenz geprüft (das Board eines gelöschten Features käme wieder); sonst erfüllt.
- 2026-12-23: Das offene Kriterium geht als Folgeticket 104 weiter.
