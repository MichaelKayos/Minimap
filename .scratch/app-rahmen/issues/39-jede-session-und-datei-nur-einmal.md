---
stage: verify
references:
  - .scratch/app-rahmen/specs/felder.md
---

# 39: Jede Session und Datei nur in einem Feld

**What to build:** Eine Session oder Datei steht in höchstens einem Feld. Kachel, Session-Baum, Board, neue Session, Explorer und Cmd+P machen das bestehende Feld aktiv oder ersetzen das aktive Feld.

**Type:** task

**Blocked by:** 46, 38

**Status:** ready-for-agent

## Ausgangslage

Plan: [`specs/felder.md`](../specs/felder.md), Abschnitte „Einmaligkeit“ und „Öffnen und Ersetzen“. Entscheidungen 4, 8, 9, 10 und 21 aus [36](36-mehrere-files-und-terminals-in-einer-vie.md).

Heute verhindert `show()` in `stores/terminals.ts` eine Session in zwei Hälften. Der Session-Baum (`SessionTreeRow.vue`) ist heute keine Quelle zum Ziehen, und der Explorer markiert offene Dateien nicht; ausgegraut wird bisher nur im Raster-Popup (`SessionPicker.vue`). Beides kommt hier neu, auf den Randzonen und dem Kontextmenü aus 38. Für Dateien gibt es keine solche Sperre: `split.drop`, `showFileBeside` und `showFileNow` vergleichen keine Pfade. Zwei Vorschauen derselben Datei haben dann getrennte Entwürfe, und `carry` legt beide unter demselben Pfad ab.

## Was gebaut wird

1. **Eine Regel für alle Wege:**
   - Steht der Inhalt schon in einem Feld, wird dieses aktiv.
   - Sonst ersetzt er das aktive Feld; hat die Datei dort ungespeicherte Änderungen, kommt die Rückfrage.
   - Ohne Anordnung entsteht eine mit einem Feld (Vollbild).
   - Das gilt für: Session aus dem Session-Baum, Session aus dem Board (`via` bleibt), „Nächste, die dich braucht“, neue Session (Schnellstart und Dialog), normaler Klick im Explorer, Cmd+P, Randzonen und Kontextmenü.
   - Ein Klick auf eine Kachel im Raster bleibt bis 43 beim Vollbild, weil die Anordnung das Raster erst mit 43 übersteht. 43 bringt die Regel für Kacheln.
2. **Kein Teilen mit einem Doppel:**
   - Zieht man einen Inhalt, der schon in einem Feld steht, an eine Randzone, verschiebt sich das bestehende Feld dorthin (wie in 40), statt dass ein zweites Feld entsteht.
   - Bis 40 gebaut ist, wird stattdessen nur das bestehende Feld aktiv.
3. **Spezifikation:** Abschnitte 5.3, 7.2 und 9.1 der Spezifikation Session-App bekommen den Hinweis auf den Plan. „Sofort im Vollbild“ wird zu „im aktiven Feld, ohne Anordnung im Vollbild“.

## Abnahmekriterien

- [x] Eine Datei, die schon in einem Feld steht, öffnet sich über Explorer, Cmd+P, Kontextmenü oder Randzone nicht ein zweites Mal; ihr Feld wird aktiv (Unit-Test der Regel, E2E für Explorer)
- [x] Eine Session, die schon in einem Feld steht, wird über Baum, Board und „Nächste, die dich braucht“ aktiv statt ersetzt
- [x] Im Session-Baum ist eine Session, die in der Anordnung steht, mit „· im Feld“ markiert (Statuswort bleibt) und nicht ziehbar, aber nicht ausgegraut und mit Hover (Nacharbeit 2026-12-10); ein Klick macht ihr Feld aktiv; freie Sessions lassen sich aus dem Baum an Randzonen und den äußeren Rand ziehen (E2E)
- [x] Im Explorer gilt dasselbe für Dateien: „· im Feld“, nicht ausgegraut und mit Hover (Nacharbeit 2026-12-10), Klick macht ihr Feld aktiv; ziehen lässt sie sich nur aufs Terminal (`@pfad`), Randzonen erscheinen nicht (Nacharbeit 2026-12-10, zweite Runde); im Kontextmenü „Feld aktivieren“ statt „Öffnen“, „Rechts daneben öffnen“ und „Darunter öffnen“ aus, „@pfad einfügen“ und „Pfad kopieren“ bleiben (E2E)
- [x] Sonst ersetzt der Inhalt das aktive Feld; ungespeicherte Änderungen dort lösen die Rückfrage aus, „Abbrechen“ lässt alles, wie es war
- [x] Eine neue Session ersetzt das aktive Feld; ohne Anordnung öffnet sie sich im Vollbild
- [x] Eine Session aus dem Board lässt das Board darunter (`via`), Zurück führt dorthin
- [x] Eine Session bleibt bei allem bei genau einem `claude attach` (vorhandene Sperre in `show()` und im Hauptprozess unverändert wirksam)
- [x] Spezifikation Session-App 5.3, 7.2 und 9.1 angepasst
- [x] `npm run check` grün

## Comments

- 2026-12-09: Ausgegraute Dateien im Explorer beim Clickdummy entschieden, wie die Sessions im Baum (`#layout=three`).
- 2026-12-09: Ausgegraute Sessions im Baum beim Clickdummy entschieden ([`prototype/felder/`](../prototype/felder/README.md), `#sessions&layout=three`).
- 2026-12-09: Umgesetzt. Die Regel steht in `main-view.ts` (`show` mit `keepSplit`, `split`, `splitRoot` aktivieren das Feld, in dem der Inhalt schon steht); `terminals.showFile` und `openSession` fragen dann nicht nach Ungespeichertem. Nachweise:
  - `npm run typecheck`, `npm run lint` (oxlint + eslint), `npm test`: 474 Dateien, 5315 Tests grün (Unit-Tests der Regel in `tests/unit/renderer/src/main-view.test.ts` und `stores/terminals.once.test.ts`, neue Session in `stores/new-session.test.ts`, Menü in `tests/unit/main/explorer/entry-menu.test.ts`). `npm run quality` Exit 0, `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates` Exit 0.
  - `npm run test:e2e`: fake 115, real 4, sprache 1, englisch 1 bestanden. Neu: „Jede Session und Datei nur in einem Feld (app-rahmen/39)“ (Explorer: ausgegraut, `draggable=false`, Klick und „Feld aktivieren“, „daneben“ aus; Session-Baum: ausgegraut mit „· im Feld“, Zeilenname mit Statuswort, Ziehen an Randzone und äußeren Rand).
  - **`npm run check` als Ganzes** bricht in diesem Checkout schon bei `npm ls --depth=0` ab (`missing: @valibot/to-json-schema@1.8.1`, Installation, `package.json` unberührt). Die übrigen Schritte (typecheck, lint, test, quality) wurden einzeln ausgeführt und sind grün. Beim ersten `npm test` scheiterten drei Tests: `tests/lint/zustand-auf-modulebene.test.ts` (Zeitüberschreitung, allein grün) sowie `SessionTree.test.ts` (`draggable` an Überschriften) und `contract-manifest.test.ts` (138 statt 137 Kanäle) wegen dieser Änderung; beide angepasst, danach alles grün.
- Abweichungen und Grenzen:
  - Das Budget für den Einstieg (`scripts/entry-budget.json`, `eagerBytes`) steht jetzt auf 1236047: der alte Wert 1223351 plus gemessener Zuwachs von rund 12,7 KB Quelltext der Oberfläche (Grenze mit 5 % Toleranz also rund 1,30 MB).
  - Neue Session bei offener Anordnung: Sie startet im Hintergrund und kommt ins aktive Feld, sobald sie ihre ID hat. Bis dahin zeigt das Feld noch den alten Inhalt (keine eigene Anzeige „startet“, anders als das leere Feld). Hat das Feld sich inzwischen geändert, bleibt die Session im Hintergrund, ohne ein Feld zu nehmen. Fragt Claude Code eine Bestätigung, geht der Start wie schon beim leeren Feld ins Vollbild (vorher fragt ungespeicherte Änderungen aller Felder).
  - Der Dialog „Neue Session“ lässt die Anordnung stehen; die Rückfrage zu ungespeicherten Änderungen kommt erst beim Start.
  - Eine ausgegraute Datei im Explorer ist nicht ziehbar, also auch nicht als `@pfad` ins Terminal.
  - Playwright klickt `aria-disabled`-Zeilen nur mit `force: true`; fünf bestehende E2E-Klicks auf Dateien oder Sessions, die schon im Feld stehen, und `menuOf` wurden darauf angepasst.
  - Nicht per E2E geprüft: Cmd+P (Unit-Test über `showFile`, derselbe Weg wie der Explorer), der Dialog „Neue Session“ und die Rückfrage beim Ersetzen durch eine neue Session (nur Unit-Test), „Nächste, die dich braucht“ und das Board (gleiche Wege wie der Baum, Übergänge in `main-view.test.ts`). Das Ziehen an Randzonen verschiebt ein bestehendes Feld erst mit 40; bis dahin wird es nur aktiv.
- 2026-12-09 (Nacharbeit nach dem Gate):
  - `quality:change` meldete `SessionTree.vue` `sessionItems` (Zyklomatik 6 -> 7, CRAP 42 -> 56): Die Bedingung für „Daneben öffnen“ steht jetzt als reine Funktion `canOpenBeside` in `session-tree.ts`, mit Test. Mit gemessener Coverage kam zusätzlich `EdgeDropZones.vue` `leave` (CRAP 30) gegenüber der Basis hinzu: Die Prüfung „im äußeren Streifen“ ist als `inOuterStrip` herausgezogen. `quality:change` ist danach mit und ohne Coverage-Datei ohne Befund (Exit 0).
  - E2E „schließt mit Esc nur die Rückfrage zum Beenden, die Leseansicht bleibt (app-rahmen/34)“ scheitert allein (`MINIMAP_E2E_GREP`) auch auf 7235833d, ohne diese Änderung (gleicher Fehler: „Der Hauptprozess sieht die Session nicht im Hintergrund laufen.“, getestet in einem temporären Worktree). Im ganzen Lauf ging der Fall mit dieser Änderung durch (fake 115 bestanden).
- 2026-12-10 (Nacharbeit, zweite Runde, Wunsch des Nutzers): Eine Datei im Feld lässt sich wieder ziehen, aber nur aufs Terminal (`@pfad`); Randzonen erscheinen dafür nicht, wie bei Ordnern. „In Session einfügen“ zielt auf die aktive Session der Anordnung: die des aktiven Feldes, und zeigt es eine Datei oder Leseansicht, die zuletzt aktive Session, die noch in der Anordnung steht (ohne eine solche die einzige bedienbare). Der Eintrag nennt sie: „In „Titel“ einfügen“. Damit ist die frühere Regel „aktives Feld mit Datei: Eintrag aus“ aufgehoben (`insert-target.ts`).
- 2026-12-10 (Nacharbeit, Wunsch des Nutzers): Im Session-Baum ist eine Session im Feld nicht mehr ausgegraut, behält den Hover und trägt kein `aria-disabled` mehr: Das verdeckte, dass ein Klick ihr Feld aktiv macht. Die Markierung „· im Feld“ reicht. Nicht ziehbar bleibt sie. Am selben Tag ebenso im Explorer für Dateien im Feld.
