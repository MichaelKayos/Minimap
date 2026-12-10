# 191: E2E-Fenster fest auf das CI-Maß 1024 × 684

**What to build:** Der E2E-Start setzt das Fenster überall auf 1024 × 684, das Maß der CI, damit Fehler wegen der Breite schon lokal auffallen.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 6.15, Größe S, Modell `sonnet`.

## Entwurf

Bezug: Entscheidung 23 im Gespräch nach Welle 5; „Stand nach Welle 3“ im Plan (drei E2E-Fälle aus app-rahmen/41, 43 und 44 waren nur in der CI rot, weil das Fenster dort 1024 × 684 misst; Ursache in [app-rahmen/43](../../app-rahmen/issues/43-anordnung-je-umgebung-merken.md), Comments).

**Heute:** `launch()` in `tests/e2e/support/harness.mjs:40-53` startet die App und nimmt das erste Fenster, wie es kommt; lokal unter xvfb ist es größer als in der CI. Der Treiber kann die Größe setzen: `resize` (`setSize`, `tests/e2e/support/driver.mjs:305-312`) und `resizeContent` (Z. 316). In app-rahmen/43 wurde 1024 × 684 vorübergehend mit `resizeContent` im Fall nachgestellt.

**Was:**
- Der Start im Harness setzt jedes Fenster, das ein Fall bekommt, auf 1024 × 684. Ob das Maß der CI die Größe des Fensters oder die des Inhalts ist, prüft das Paket zuerst (Fehlerbild im Artefakt der CI) und nennt es im Ticket.
- Fälle, die selbst eine Größe setzen, behalten sie.
- Fälle, die mit dem festen Maß lokal rot werden, sind echte Befunde: Sie werden behoben oder als eigenes Ticket gemeldet, nicht durch ein anderes Maß umgangen.

## Abnahmekriterien

- [ ] Ein Fall prüft am Start, dass das Fenster 1024 × 684 misst (lokal unter xvfb und in der CI).
- [ ] Die E2E-Stufe `fake` ist lokal mit dem festen Maß grün (ganze Stufe nur, wenn kein anderer Agent läuft, sonst durch den Koordinator am Ende der Welle); jeder Fall, der dafür geändert wurde, steht mit Grund im Ticket.

## Comments

- 2026-12-10, angelegt aus dem Gespräch nach Welle 5 (Plan Politur, Welle 6).
- 2026-12-10, umgesetzt: `launch()` in `tests/e2e/support/harness.mjs` setzt über `app.evaluate` jedes Fenster auf 1024 × 684, die schon offenen und jedes, das `browser-window-created` meldet (im Hauptprozess, vor dem ersten Bild; Fälle, die danach selbst `resize`/`resizeContent` rufen, behalten ihre Größe). Kein Produktcode berührt. Neuer Fall am Anfang von `01-erster-start.e2e.mjs`: `host.window.size` ist `[1024, 684]` und `innerWidth × innerHeight` ebenso.
  - **Fenster oder Inhalt:** Der Rahmen hat keine Titelleiste des Systems, unter Linux fallen beide zusammen (`innerWidth/innerHeight` = 1024 × 684 nach `setSize`). Unter macOS/Windows nicht nachgestellt. Das Fehlerbild der CI im Artefakt wurde nicht neu geprüft; app-rahmen/43 nennt „Fenster 1024 × 684“.
  - **Geprüft:** `npm run build:e2e`, dann `MINIMAP_E2E_GREP="misst wie in der CI" node tests/e2e/run.mjs --stage=fake`: 1 bestanden (Fenster und Inhalt 1024 × 684 unter xvfb 2560 × 1600). **Nicht geprüft:** ganze Stufe `fake` (Speicher, laut Regeln der Koordinator am Wellenende); Fälle, die lokal mit dem festen Maß rot würden, sind daher noch nicht bekannt.
  - **Screenshots:** `capture()` in `tests/e2e/fake/support/shared.mjs` setzt den Viewport selbst auf 1200 × 800; es gibt keine Referenzbilder und keinen Bildvergleich (`toHaveScreenshot`/`toMatchSnapshot` kommen in `tests/` nicht vor). `npm run screenshots` hängt nicht vom Fenstermaß ab, wurde nicht gelaufen.
- 2026-12-10, CI unter macOS (Lauf https://github.com/MichaelKayos/Minimap/actions/runs/48571580169): Das Fenster misst dort 1024 × 681, weil macOS die Höhe auf den Arbeitsbereich des Bildschirms kürzt. Der Fall prüft unter macOS darum eine Höhe zwischen 670 und 684 (Fenster und Inhalt gleich), sonst genau 684. Die volle Stufe `fake` war lokal mit dem festen Maß grün (143 Fälle).
