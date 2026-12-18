---
stage: verify
references:
  - .scratch/app-rahmen/specs/seitenleiste.md
  - .scratch/app-rahmen/issues/70-seitenleiste-workspace-und-feature-backlog.md
---

# 77: Sessions und Workspace in einer Seitenleiste

**What to build:** Der Ribbon-Bereich „Sessions“ geht im Bereich „Workspace“ auf. Die Seitenleiste von Workspace zeigt oben die Workspaces mit der Möglichkeit, einen weiteren anzulegen, und darunter den Abschnitt „Sessions“ mit allem, was der Bereich Sessions bisher konnte: Session-Baum, Weg zu „Alle Sessions“, Neue Session, Filtern, Alle zuklappen. Der Name des aktiven Workspace zieht aus der Statusleiste neben den Namen „Workspace“ und öffnet als Text mit Chevron die Liste aller Workspaces.

**Type:** task

**Status:** ready-for-agent

## Entscheidungen (Nutzer, 2026-12-15)

- Der Ribbon-Bereich Sessions entfällt. Der Zähler „braucht dich“ wandert auf Workspace. Ein gemerktes `sessions` öffnet Workspace, und „Gehe zu › Sessions“ (Strg+Umschalt+S) bringt den Fokus in den Session-Baum des Workspace.
- Die Liste zeigt die Arbeitsanordnung, eine ungespeicherte Ansicht und die gespeicherten Ansichten, ohne Anordnungsvorlagen. Die Vorlagen gibt es beim Anlegen.
- Das Plus „Neuer Workspace …“ fragt gleich nach einem Namen und speichert die aktuelle Anordnung als neuen Workspace, der danach aktiv ist (Nachtrag 2026-12-15, zuerst öffnete es den Umschalter). Unter dem aktiven Workspace stehen eingerückt die Felder seiner Anordnung.
- Der aktive Workspace steht neben dem Namen als Text mit Chevron, nicht als Knopf im Aussehen. Er öffnet den Umschalter mit allen Workspaces und ersetzt die Anzeige in der Statusleiste.

## Acceptance criteria

- [x] Das Ribbon hat sieben Bereiche ohne Sessions. Der gemerkte Wert `sessions` liest sich weiter und gilt als Workspace (`STORED_RIBBON_AREAS`, `ribbonAreaOf`).
- [x] Das Raster „Alle Sessions“ gehört zum Workspace: Der gewählte Bereich folgt ihm, und der Name des Abschnitts Sessions führt hin (mit Pfeil zurück, solange eine Session offen ist).
- [x] Workspace zählt im Ribbon „braucht dich“, sonst „läuft“, sonst die Felder. Die Zahl auf dem Symbol und die Summe der Titelzeile bleiben gleich.
- [x] Strg+Umschalt+S wählt Workspace, behält die Seite und setzt den Fokus in den Session-Baum. Strg+Umschalt+A deckt die Session dort auf.
- [x] Die Liste der Workspaces wechselt per Klick oder Enter. Eine gespeicherte Ansicht hat ein Kontextmenü (Rechtsklick, Kontextmenütaste, Umschalt+F10) mit Umbenennen, Duplizieren und Löschen. Unter dem aktiven stehen die Felder.
- [x] Der aktive Workspace steht neben „Workspace“ mit Chevron und öffnet den Umschalter. Er trägt den Anker für das Kürzel des Umschalters. Die Statusleiste zeigt ihn nicht mehr.
- [x] Glossar und `docs/user-flows.md` sind nachgezogen.

## Comments

- 2026-12-15: `npm run check:fast` (NODE_ENV=test, 2 Worker) grün: 978 Testdateien, 9114 Tests. `npm run quality:change` ohne Fund. Der volle `npm run check` lief nicht: Auf diesem Rechner waren nur etwa 2 GB frei, und ESLint läuft dann aus dem Speicher (bekannt). Das muss die CI oder die Prüfung nachholen.
- E2E (fake), nur die betroffenen Dateien: 02, 03, 05, 14c, 14d, 15, 16, 22, 22b bis 22j, 25, 31 und 43 bestehen. Die ganze Suite (`npm run test:e2e:parallel`) lief nicht.
- Live in der Dev-App geprüft (`npm run live`, leerer Testordner): sieben Bereiche im Ribbon, Workspaces oben mit dem eingerückten Feld eines Terminals, darunter der Abschnitt Sessions, der Umschalter am Chevron. „Workspace“ wird nicht gekürzt, der Name des aktiven Workspace kürzt sich zuerst.
- Plus und Chevron öffneten zuerst denselben Umschalter. Auf Wunsch des Nutzers speichert das Plus jetzt direkt; ohne Anordnung ist es deaktiviert.
- Der Chevron zeigt auch ohne Anordnung „Aktuelle Anordnung“, weil er der Weg zu allen Workspaces ist. Die Statusleiste zeigte früher nichts ohne Anordnung.
