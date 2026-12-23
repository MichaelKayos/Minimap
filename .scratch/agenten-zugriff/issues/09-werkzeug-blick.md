---
stage: verify
---

# 09: Anwendungsfall 1: Blick als Bild (`view.capture`)

**What to build:** `view.capture` (MCP `view_capture`, CLI `minimap view capture --out <datei>|-`) nimmt das gemeinte Fenster auf, verkleinert und kodiert das Bild nach den Messungen aus 03 und gibt es mit Ansicht, Zeit und Maßen zurück, nur mit der Stufe „Sehen“.

**Type:** task

**Blocked by:** 03, 06, 08

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Port für die Aufnahme des Fensters (Adapter unter `src/main/adapters/electron/`, Fake unter `tests/fakes/`), mit Frist; Fehler sind `capture-failed`, nie eine Ausnahme.
  - Prüfung: standard · Konformitätstest für Fake und Adapter · manual
- [x] Die CLI schreibt das Bild nur an den Ort aus `--out` (`-` heißt stdout, die Hülle dann auf stderr); ohne `--out` Grund `invalid-input`.
  - Prüfung: standard · Test beider Wege · manual
- [x] Studio-Gäste nach Spike 03 (Q12): fehlen sie im Bild, nennt das Ergebnis `partial: ['studio']`.
  - Prüfung: standard · Test mit Fake-Aufnahme ohne Gast · manual
- [x] Nicht sichtbares Fenster (minimiert, Tray) antwortet `window-hidden` ohne Aufnahme.
  - Prüfung: standard · Test · manual
- [x] Längste Kante höchstens 1568 px, Format nach 03; Bild bleibt unter der Grenze aus 06.
  - Prüfung: standard · Test mit großem Fenster und HiDPI · manual
- [x] Minimap speichert kein Bild; im Verlauf der Aufrufe steht nur „Blick aufgenommen“ mit Zeit und Client.
  - Prüfung: review · Kein Schreiben auf die Platte im Pfad der Aufnahme · manual
- [ ] Gemessen und festgehalten: Zeigen Claude Code und Codex das Bild aus der Antwort, und wie zählt Codex es gegen `output_token_limit`? → verschoben nach agenten-zugriff/19 (2026-12-22)
  - Prüfung: critical · Live mit beiden Clients, Bestätigung des Nutzers · manual

## Comments

- 2026-12-20 (Prüfung: Messung Codex 0.175.0, Orchestrator): 09.7 gemessen (`.scratch/agenten-zugriff/research/codex-messung/ergebnis.md`). Das Bild aus dem Ergebnis kommt beim Modell an und wird richtig beschrieben; 64×64 kostet etwa +225, 1568×980 etwa +2100 Eingabe-Tokens, nichts abgeschnitten. Claude Code nicht gemessen.
- 2026-12-21 (Prüfung: Übergabe, Orchestrator): CI grün auf 2f6a7c3f5 ([Lauf 50675038144](https://github.com/MichaelKayos/Minimap/actions/runs/50675038144): Format, Typen, oxlint, ESLint, Unit-Tests mit Coverage, fallow, Build, E2E der betroffenen Specs unter Linux; HEAD b1a039ea1 ändert danach nur die Notiz in Ticket 17); lokal `node tests/e2e/run.mjs --affected=7918934d2` 190/190 bestanden, `npm run quality:change -- --base origin/main` ohne neue Befunde. 09.1 Konformität `tests/unit/main/adapters/electron/window-capture-conformance.ts` für Fake (`window-capture.fake.test.ts`) und Adapter (`window-capture.test.ts`, Frist bei hängender Aufnahme: `capture-failed`). 09.2 `tests/unit/main/app/minimap-cli.test.ts` (`--out <datei>`, `--out -` mit Hülle auf stderr, ohne `--out` `invalid-input`) und `tests/unit/shared/agent-api/cli-face.test.ts`. 09.3 `tests/unit/main/agent-api/view/view-capture.test.ts` (`partial: ['studio']`), Zusammensetzen nach Spike 03 `tests/unit/shared/agent-api/glance.test.ts`. 09.4 `view-capture.test.ts`, `view-face.test.ts`, Konformität („verborgen oder minimiert window-hidden“). 09.5 `view-capture.test.ts` (HiDPI 3262 × 1958 → 1568 × 941, PNG wie in 03, `reply-too-large`). 09.6 kein Schreiben auf die Platte in `src/main/agent-api/view/` und `src/main/adapters/electron/window-capture.ts`, Eintrag „Blick aufgenommen“ `tests/unit/renderer/src/settings/mcp-server-rows.node.test.ts`. Offen: 09.7, gemessen nur Codex 0.175.0 (Kommentar oben), Claude Code nicht, und die Bestätigung des Nutzers fehlt. Darum kein `stage`. Von Hand: Blick mit Claude Code abrufen und prüfen, ob es das Bild zeigt.
- 2026-12-22 (Aufteilung, Orchestrator): Kriterium 7 (Messung mit Claude Code, Bestätigung des Nutzers) ist ins Folgeticket [19](19-view-capture-bild-in-claude-code-messen.md) verschoben; hier bleibt es ungehakt. Codex ist gemessen.
- 2026-12-22 (Prüfung, Orchestrator): CI grün auf c25b1897c (https://github.com/MichaelKayos/Minimap/actions/runs/51082065132). Offene Kriterien sind in Folgetickets verschoben (siehe Aufteilung); der Rest ist erfüllt. In die Prüfspalte.
