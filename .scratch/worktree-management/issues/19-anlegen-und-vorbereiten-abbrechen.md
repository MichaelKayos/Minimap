---
stage: build
---

# 19: Anlegen, Kopieren und Vorbereiten abbrechen

**What to build:** Solange ein Worktree angelegt, Dateien kopiert oder die Vorbereitung ausgeführt wird, und bei der Rückfrage zur Vorbereitung (Q34), kann der Nutzer abbrechen.

**Type:** task

**Blocked by:** 04, 06

**Status:** ready-for-agent

Priorität P1, aus dem UX-Review vom 11. Dezember 2026 (Befunde 4 und 16).

## Was passiert

Die Vorbereitung hat 20 Minuten Zeit (`src/main/git/prepare-worktree.ts`), `worktree add` 5 Minuten (`src/main/adapters/git-cli/git-cli.ts`). „Abbrechen“ gibt es erst nach einem Fehler (`StartFailure.vue`; `cancelNewSession` kehrt ohne Fehler früh zurück, `src/renderer/src/stores/new-session.ts`). Solange ein Start läuft, führt jede weitere „Neue Session“ zu diesem Aufbau zurück: Ein hängendes `npm ci` sperrt bis zu 20 Minuten jeden Start im Fenster.

Die Rückfrage zur Vorbereitung bietet nur „Ohne Vorbereitung starten“ und „Ausführen“ (`StartApproval.vue`), nennt nicht, woher die Befehle kommen, und erteilte Zustimmungen lassen sich nirgends sehen oder widerrufen (`src/main/git/setup-approval.ts`).

## Entwurf

- „Abbrechen“ / “Cancel” an den laufenden Schritten „Worktree anlegen“, „Dateien kopieren“, „Vorbereiten“. Abbrechen beendet den Schritt (`AbortController` gibt es in `prepare-worktree.ts`); der Schritt zeigt „abgebrochen“ / “cancelled”, der Worktree bleibt, der nächste Schritt bietet „Ohne Vorbereitung starten“ und „Abbrechen“.
- Die Rückfrage zur Vorbereitung bekommt „Abbrechen“; über dem Block der Befehle als Beschriftung die Quelle: „.minimap/worktree.json“ oder „package-lock.json → npm ci“.
- Erteilte Zustimmungen unter „Workflow konfigurieren › Worktrees“ mit „Zustimmung entziehen“ / “Revoke”.

## Entscheidungen (Interview 2026-12-11)

- **Abbrechen bei „Worktree anlegen“:** ja. Minimap beendet `git worktree add` und entfernt den halb angelegten Worktree, den sie gerade selbst angelegt hat, sofort wieder (Ordner und Branch); der Schritt zeigt „abgebrochen“.
- **Abbrechen der Vorbereitung:** Der Worktree bleibt mit Zustand „nicht vorbereitet“ (Ticket 20); der nächste Schritt bietet „Ohne Vorbereitung starten“ und „Abbrechen“ (kein Start).

## Abnahmekriterien

- [x] Während „Worktree anlegen“, „Dateien kopieren“ und „Vorbereiten“ steht „Abbrechen“; danach ist der Start frei für eine neue Session.
- [x] Ein abgebrochener Schritt zeigt „abgebrochen“; laufende Prozesse der Vorbereitung sind beendet.
- [x] Die Rückfrage zur Vorbereitung hat „Abbrechen“ und nennt die Quelle der Befehle.
- [x] Erteilte Zustimmungen lassen sich in der Konfiguration sehen und entziehen.

## Comments

- 2026-12-11, aus dem UX-Review der Worktree-Abläufe.

**2026-12-11:** Gebaut in Welle 2, Prüfung am Ende (Commits `bfec1fb8`, `1d8ab51c`, `1561034c`, `e7fdbe46`, `92ba1ffe`, `1a44701c`, `2fa753ff`, `ad57affb` auf `feature/worktree-ux-19`).
- Abbruch im Hauptprozess: neue Anfrage `new-session.cancel` mit der `requestId` des Starts (je Fenster). `git worktree add` wird beendet (macOS/Linux SIGTERM, Windows `taskkill /T` im Worker), die Vorbereitung über ihr eigenes Signal (`taskkill /T` wie bisher bei Zeitlimit).
- Abbruch beim Anlegen: führt `worktree list` den Ordner, entfernt `discardIncomplete` ihn samt Branch (ADR 0016, Q42); sonst löscht Minimap nur den eben mit `-b` angelegten Branch, wenn er 0 Commits voraus ist (ADR 0016 ergänzt). Verweigert das Entfernen, bleibt es beim Schritt „Worktree unvollständig“. Kam der Abbruch, als `worktree add` schon fertig war, bleibt der Worktree als nicht vorbereitet.
- **Für Ticket 20:** `worktrees.json` hält je Worktree `prepared: false`, wenn die Vorbereitung des letzten Starts nicht fertig wurde (abgebrochen, gescheitert, Rückfrage abgelehnt oder offen); gelingt sie, fällt das Feld weg. Lesen: `isPrepared(env, path)` in `src/main/git/worktree-memory.ts`, schreiben: `worktrees.markPrepared`.
- Die Liste in „Workflow konfigurieren › Worktrees“ zeigt die Zustimmung des Ordners dieses Fensters (eine je Ordner), nicht die aller Ordner. Das Entziehen wirkt sofort, nicht erst mit „Speichern“.
- Abweichung von der Entscheidung „Ordner und Branch entfernen“: Wird `git worktree add` beendet, bevor Git den Worktree eingetragen hat, entfernt Minimap nur den leeren Branch; ein Ordner, den Git schon angelegt hatte, kann liegen bleiben (ohne `--force` und ohne Eintrag in `worktree list` fasst Minimap ihn nicht an, ADR 0016). Nicht nachgestellt.
Prüfungen: `check:fast -- feature/worktree-ux` grün (Exit 0; 528 Testdateien, 6319 Tests grün, 30 übersprungen); ESLint der geänderten Dateien ohne Fehler (nur die bekannten max-lines-Warnungen: `WorkflowConfigDialog.vue` bleibt bei 589 Zeilen, `terminal.test.ts` war schon darüber, +1 Zeile); `quality:change -- --base feature/worktree-ux` ohne neuen Befund. E2E-Fall in `23-worktrees.e2e.mjs` um die Quelle über der Rückfrage ergänzt, nicht ausgeführt.
