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

- [ ] Während „Worktree anlegen“, „Dateien kopieren“ und „Vorbereiten“ steht „Abbrechen“; danach ist der Start frei für eine neue Session.
- [ ] Ein abgebrochener Schritt zeigt „abgebrochen“; laufende Prozesse der Vorbereitung sind beendet.
- [ ] Die Rückfrage zur Vorbereitung hat „Abbrechen“ und nennt die Quelle der Befehle.
- [ ] Erteilte Zustimmungen lassen sich in der Konfiguration sehen und entziehen.

## Comments

- 2026-12-11, aus dem UX-Review der Worktree-Abläufe.
