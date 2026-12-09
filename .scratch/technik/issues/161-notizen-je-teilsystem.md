---
stage: verify
---

# 161: Notizen je Teilsystem: Regeln und bekannte Fallen bei Sessions, Terminal, Vertrag

**What to build:** Kurze `CLAUDE.md` in `src/main/sessions/`, `src/main/terminal/` und `src/shared/contract/` mit Regeln und bekannten Fallen, je höchstens 40 Zeilen.

**Type:** task

**Blocked by:** codebase-quality/71

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 0.7. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 8.3. **Was:** Kurze `CLAUDE.md` neben dem Code, die Claude Code beim Arbeiten im Ordner lädt: `src/main/sessions/` und `src/main/terminal/` (die Regel „nie zwei Prozesse an einer Session“, wer sie heute durchsetzt, die bekannten Fallen: Anhängen über ein Neuladen, `/clear`, Start-Terminal, Absturz des Helfers), `src/shared/contract/` (Verweis auf das Rezept, Anfrage oder Nachricht). Je Datei höchstens 40 Zeilen; Regeln und Fallen, keine Beschreibung des Codes.

## Abnahmekriterien

- [x] Drei Dateien; jede Falle nennt Ticket oder Commit, aus dem sie stammt.
- [x] Nichts darin wiederholt `GLOSSARY.md` oder einen ADR; es verweist.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 0.
- 2026-12-09, Entwurf geschrieben (Kriterien nicht abgehakt, Status unverändert): `src/main/sessions/CLAUDE.md` 22 Zeilen, `src/main/terminal/CLAUDE.md` 16 Zeilen, `src/shared/contract/CLAUDE.md` 21 Zeilen. Jeder genannte Pfad und jede Funktion mit `test -e` und `grep` nachgeprüft. Belege je Falle:
  - Anhängen über ein Neuladen: `.scratch/terminal/issues/23-anhaengen-waehrend-des-neuladens.md`, Commit `dbaf34dd`.
  - `/clear`: Commit `e3698ec2` (`clearedFrom`, beobachtet mit `claude` 2.1.340); offene Frage (zwei `attach`?) aus `docs/review/foundation-review-2.md` 3.6 und Paket 1.6 im Plan Politur, dort noch kein Ticket.
  - Start-Terminal: Review 3.7 und Paket 1.7 (noch nicht behoben), Commit `0c2638ef`; Start blockiert Anhängen anderer Fenster: Review 3.4, Paket 1.4.
  - Absturz des Helfers: ADR 0008, `.scratch/sessions/issues/31-kacheln-im-aufbau-und-nach-fehlern.md`, `.scratch/technik/issues/114-pty-port-offene-zusagen-und-startmarke-als-daten.md`.
  - Fortsetzen wartet auf alle Fortsetzen: `.scratch/sessions/issues/17-fortsetzen.md`.
  - Vertrag: Commit `f19a88f2` (technik/127), `.scratch/technik/issues/125-ausgaben-und-ereignisse-als-schemas.md` (Commit `57c4cb33`, ADR 0014), technik/116, Review 3.5.
  - Weggelassen, weil nicht belegt: Fallen zu node-pty selbst und zum Absturz außerhalb von Windows.

- 2026-12-09, Koordinator, Abschluss Welle 0: `npm run check` grün (482 Testdateien, 5357 Tests), `npm run test:e2e` grün (fake 103, real 3, sprache 1, englisch 1), `quality:change` gegen den Stand nach der Formatierung (ff364354) ohne neuen Befund mit Gate; Reviews Standards und Spezifikation eingearbeitet (bc36e9fb). CI auf PR 20, Stand e553c8be: Prüfungen grün unter Windows, macOS und macOS mit Node 26 (https://github.com/MichaelKayos/Minimap/actions/runs/48414495281), Electron E2E grün unter Windows und macOS (https://github.com/MichaelKayos/Minimap/actions/runs/48414495287; macOS im zweiten Versuch, der erste bekam keinen Runner). Kriterien abgehakt, in die Prüfspalte.
