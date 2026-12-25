---
stage: verify
---

# 74: `return-focus` als Vorgabe in `ModalDialog`

**What to build:** Ein Dialog gibt den Fokus nach dem Schließen an das Element zurück, das ihn beim Öffnen hatte, ohne dass der Aufrufer es angibt; vorher steht fest, ob der Fokus heute wirklich verloren geht.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Komponenten-Bibliothek des Rahmens](../specs/komponenten-bibliothek.md) · ohne Gate · Entscheidung 12

Befund 7 der [Prüfung](../../../docs/review/plan-komponenten-bibliothek-2026-12-24.md): 28 von 108 Dialogen setzen `return-focus` nicht. Mit `npm run live` im eigenen Profil; nie in eine Session des Nutzers schreiben.

## Abnahmekriterien

- [x] Zuerst der Befund: Für mindestens fünf der Dialoge ohne `return-focus` steht fest, wo der Fokus nach dem Schließen in der laufenden App liegt.
  - Prüfung: review · Kommentar nennt je Dialog Auslöser und Fokus danach · manual
  - Beleg: review · sechs Dialoge mit Auslöser und Fokus danach im Kommentar; das Review hat die Messung in der App nicht wiederholt · 68afc9ecd
- [x] Geht der Fokus verloren, gibt `ui/ModalDialog.vue` ihn ohne Angabe an das Element zurück, das ihn beim Öffnen hatte; ein Dialog kann das abwählen. Geht er nirgends verloren, endet das Ticket mit dem Befund und ohne Änderung am Code.
  - Prüfung: standard · Komponententest: Fokus nach dem Schließen auf dem Auslöser, mit und ohne Angabe · test
  - Beleg: test · ModalDialog.test.ts im CI-Lauf 51795536321 „Entwurf grün“; Gegenprobe des Reviews rot · 68afc9ecd
- [x] Die Dialoge, die `return-focus` heute setzen, verhalten sich wie vorher.
  - Prüfung: standard · Bestehende Tests der Dialoge grün · test
  - Beleg: test · bestehende Tests der Dialoge im CI-Lauf 51795536321 „Entwurf grün“, keine Erwartung geändert; Terminal- und Shell-Feld mit Gegenprobe · 68afc9ecd
- [x] `docs/howto/dialog.md` nennt die Vorgabe.
  - Prüfung: standard · Rezept gegen den Diff abgeglichen · manual
  - Beleg: manual · docs/howto/dialog.md gegen den Diff, vom Review bestätigt · 68afc9ecd

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „Komponenten-Bibliothek des Rahmens“.
- 2026-12-25, Befund in der laufenden App (`npm run live`, eigenes Profil, eigener Beispielordner, Linux unter Xvfb). Auslöser per Tastatur (Enter), geschlossen mit Esc:

  | Dialog ohne `return-focus` | Auslöser | Fokus danach, vorher | Fokus danach, mit der Vorgabe |
  | --- | --- | --- | --- |
  | `AutopilotDialog` | „Autopilot off“ im Kopf von „Sessions“ | `body` | Auslöser |
  | `ProviderQuickStart` | „Quick start“ an der Karte „New session“ | `body` | Auslöser |
  | `CostPricesDialog` | „Configure prices“ auf der Kostenseite | `body` | Auslöser |
  | `McpEndpoint` (Token erneuern) | „Renew token …“ in den Einstellungen | `body` | Auslöser, auch nach der Antwort Ja |
  | `WorkflowDialog` (neues Feature, neues Epic, Projekt einrichten) | „New feature“, „New epic“, „Set Up Project …“ | `body` | Auslöser |
  | `WorkspaceNameDialog` | „Save as layout preset …“ in der Auswahl der Workspaces | Knopf der Auswahl (setzt der Aufrufer) | unverändert |

  Gegenprobe vor der Änderung: `NewSessionDialog` mit `return-focus`, geöffnet über „With options“, gab den Fokus zurück. Aus dem Studio („Create prototype …“, „From description …“) geöffnet blieb er auf `body`: Bei „Create prototype …“ verlor der Auslöser den Fokus schon vor `showModal`. Das löst die Vorgabe nicht; der Aufrufer müsste ihn setzen.
  Setzt der Aufrufer den Fokus nach dem Schließen selbst, gilt weiter seine Stelle: Nach dem Anlegen eines Features steht er auf der Überschrift des Boards.
- 2026-12-25, Befund aus dem Review behoben: Mit der Vorgabe blieb der Fokus nach „Umbenennen …“ oder „Beenden …“ aus ⋯ eines Terminalfelds und dann „Abbrechen“ auf ⋯; Weitertippen kam nicht mehr in der Session an. Vorher fiel er auf `body`, und das Terminal nahm die Tastatur. Nachgestellt im Komponententest (rot mit der Vorgabe, grün mit `returnFocus: false`) und in der laufenden App (`npm run live`, eigenes Profil, Beispielordner, nachgebautes `claude`, Linux unter Xvfb). Danach je ein Zeichen getippt:

  | Auslöser, geschlossen mit „Abbrechen“ oder Esc | Fokus vor der Korrektur | Fokus danach |
  | --- | --- | --- |
  | ⋯ „Rename …“ (Maus und nur Tastatur) | ⋯, Zeichen verloren | Terminal, Zeichen kam an |
  | ⋯ „End …“ | ⋯, Zeichen verloren | Terminal, Zeichen kam an |
  | Session-Baum „Rename …“ und „End …“, Terminal offen | Terminal | Terminal |
  | Kachel in der Übersicht, ✎ und ■ | der Knopf | der Knopf |

  `use-session-terminal-focus.ts` gibt nach diesen beiden Dialogen den Fokus von ⋯ des eigenen Feldes ab, dann entscheidet `focusStep` wie vorher. Die Vorgabe in `ModalDialog.vue` bleibt. Festgehalten in `TerminalPane.dialog-focus.test.ts`; der Ersatz für den Fokus des Browsers liegt dafür in `tests/unit/browser-focus.ts`.
  Offen: Im Feld einer Shell bleibt der Fokus nach „Close terminal“ und Esc ebenso auf ⋯ (`AskDialog.vue`, in der App gesehen). Das ist nicht geändert.
  `docs/howto/dialog.md` nennt jetzt auch den Auslöser, der schon beim Öffnen weg, gesperrt oder ohne Fokus ist.
- 2026-12-25, das Feld einer Shell bleibt in diesem Ticket: Das Review hat den Fokusverlust nach „Terminal schließen“ und Abbrechen nachgestellt und als Rückschritt aus diesem Ticket bestätigt (vorher lag der Fokus danach im Terminal). Er wird hier behoben, bevor das Ticket in die Prüfspalte geht. Der Sprung in eine andere Session aus der rechten Leiste ist älter und hat ein eigenes Ticket (terminal/83).
- 2026-12-25, Fokus im Feld einer Shell behoben (NACHARBEIT-3) und die Entscheidung ins reine Modul gezogen (NACHARBEIT-2): `menuToRelease` in `terminal/terminal-focus.ts` sagt für Session und Shell, ob ⋯ des Feldes nach dem Dialog den Fokus abgibt; bei der Shell nach der Rückfrage von „Terminal schließen“. Neuer Test `ShellTerminal.dialog-focus.test.ts`, vorher rot. „Umbenennen“ einer Shell bleibt wie vor diesem Ticket: Der Fokus liegt danach auf ⋯. In der App nicht geprüft.
- 2026-12-25, Nachbefunde NACHARBEIT-N1 und N2 behoben: `terminal-focus.node.test.ts` prüft jede Bedingung von `menuToRelease`. Test und Kommentar sagen für die Shell nicht mehr zu, dass ein Knopf außerhalb des Feldes den Fokus behält; das Terminal nimmt ihn dort wie vor diesem Ticket.
- 2026-12-25, Nachbefund NACHARBEIT-N3 behoben: Der Fall „anderer Knopf des Feldes“ in `ShellTerminal.dialog-focus.test.ts` prüft auch das Terminal. Probe: Mit `paneHolds: () => false` in `use-shell-terminal.ts` wird er rot.
- 2026-12-25, Kriterien belegt auf `68afc9ecd` (Prüfstand, Pull Request #3 im Fork, CI-Lauf 51795536321 „Entwurf grün“), vom Review bestätigt, und in die Prüfspalte gestellt. Nicht geprüft: macOS, Windows, Abdeckung und CRAP in der CI; der Lauf fährt nur das Betroffene unter Linux. `Entwurf grün` gibt keinen Merge frei.
- 2026-12-25, Rückschritt nach dem Merge von main mit #79 behoben: Nach „Neues Whiteboard …“ über das Plus der Seitenleiste lag der Fokus auf dem Plus statt auf `body`, und P erreichte das neue Board nicht. `WhiteboardCreateDialog.vue` kam mit #79 und kannte die Vorgabe nicht. Der Dialog wählt sie jetzt nach dem Anlegen ab und schließt einen Zug später (`nextTick`): `ModalDialog` liest `return-focus` erst beim Abbau, und ein Wechsel im selben Zug wie `close` kommt dort nicht an (Unit-Test ohne `nextTick` rot). Nach Abbrechen und Esc geht der Fokus weiter auf den Auslöser. Belegt unter Linux in `WhiteboardCreateDialog.test.ts` und in der Journey „Canvas bearbeiten“, der Weg nach dem Anlegen in beiden ohne die Behebung rot.

  Die übrigen Dialoge, die seit `68afc9ecd` aus main kamen oder dort geändert wurden, bleiben, wie sie sind:

  | Dialog | Grund |
  | --- | --- |
  | `WhiteboardTransferDialog` | Öffnet das Board, sein Auslöser (die Kachel) ist dann aber verborgen; in der E2E-App lag der Fokus nach Kopieren und Verschieben auf `body`, und P schaltete auf „Zeichnen“. |
  | `WhiteboardGroupDialog` | Öffnet kein Board; Anlegen führt zur Übersicht, Bearbeiten und Zuordnen wechseln keine Ansicht. |
  | `WhiteboardTemplateDialog` | Öffnet kein Board; Sichern zeigt die Vorlagen, Umbenennen bleibt dort. |
  | `AutopilotDialog` (`workflows/autopilots/`), `CostMachineDialog`, `WorkflowActionDialog`, `TriggerActivation`, `ConfirmDialog` | Setzen `return-focus` auf main selbst, die Vorgabe ändert dort nichts. |

  Nach jedem Merge von main neue Dialoge ohne `return-focus` so prüfen: Öffnet der Dialog danach eine Ansicht mit eigenen Tasten, während sein Auslöser sichtbar bleibt?
- 2026-12-25, Rückschritt nach dem Merge von `main` mit #284 behoben (RAHMEN336-1): `WorkflowDialog.vue` reicht seit #284 `returnFocus` an `ModalDialog` weiter, ohne eigene Vorgabe. Vue macht aus der fehlenden Angabe `false`, und das überstimmte die Vorgabe `true`; bei 19 Dialogen ohne Angabe ging der Fokus nach dem Schließen auf `body`. `WorkflowDialog` hat jetzt dieselbe Vorgabe. Die vier Dialoge der Releases setzen `return-focus` selbst, für sie ändert sich nichts. Belegt in `WorkflowDialog.test.ts`, ohne die Behebung rot. Nach jedem Merge von `main` auch prüfen: Reicht ein Rahmen um `ModalDialog` die Angabe weiter, braucht er dieselbe Vorgabe.
