# 41: Titelzeile: ein Behälter für Kern-Erweiterungen

**What to build:** Remote Control, der Schalter des Whiteboards und die Aufmerksamkeit stehen als Beiträge ihrer Kern-Erweiterung in der Titelzeile; Nutzer-Erweiterungen bekommen den Behälter nicht.

**Type:** task

**Blocked by:** 14, 39

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 4 · Entscheidungen 19, 36, 40, 83

**Anforderungen:** A2, A21

Nimmt Punkt 5 der Entscheidung vom 18.12.2026 in diesem Umfang zurück; das ADR aus Ticket 14 hält es fest.

**Geteilte Dateien:** `components/frame/TitleBar.vue`, `TitleBarShell.vue`, `TitleAttention.vue`, `src/renderer/src/plugins/define.ts`.

## Abnahmekriterien

- [ ] Ein Behälter der Titelzeile nimmt Komponenten nur von Kern-Erweiterungen und nur für das, was dort heute steht: Remote Control, Schalter des Whiteboards, Aufmerksamkeit.
  - Prüfung: standard · Unit-Test: Ein Manifest einer Nutzer-Erweiterung mit diesem Beitrag wird abgelehnt (`readManifest`, Entscheidung 108) · test
- [ ] Die Liste `windowParts` (`src/renderer/src/plugins/window.ts`, Skizze im Plan) steht mit den Plätzen Überlagerung, Titelzeile und Mitläufer; der Schalter des Whiteboards kommt darüber und steht auch auf der Startseite.
  - Prüfung: standard · Komponententest der Titelzeile ohne Umgebung; `npm run budget` hält · test
- [ ] `TitleBar.vue` und `TitleBarShell.vue` importieren keinen Bereich; Reihenfolge, Tasten und Aussehen bleiben.
  - Prüfung: standard · Importe in Bereiche: 0; bestehende Tests der Titelzeile grün · test
- [ ] `docs/architecture.md` und das Glossar („Region“) nennen den Behälter mit seiner Grenze.
  - Prüfung: standard · Text gegen Entscheidung 40 abgeglichen · manual
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, `windowParts` nach Entscheidung 83 nachgetragen (Ticket 13).
