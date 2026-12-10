---
stage: verify
---
# 51: Sessions auch an Features verknüpfen

**What to build:** Eine Session hängt nicht nur an einem Ticket, sondern auch an einem Feature; im Session-Baum stehen solche Sessions direkt unter der Überschrift des Features, vor seinen Tickets.

**Type:** task

**Status:** ready-for-agent

## Entscheidungen

Mit dem Nutzer geklärt am 2026-12-10:

- **Wo verknüpfen:** im Dialog „Verknüpfen …“ (Kachel und Kopf), beim Start über „Neue Session“ im Board eines Features (auch „Mit Optionen …“) und durch Ziehen im Session-Baum.
- **Ticket und Feature zugleich:** Die Session steht beim Ticket. Jede Session steht im Baum genau einmal, wie bisher.
- **Reihenfolge:** Unter der Überschrift des Features zuerst seine Sessions (laufende, dann „n beendet“), dann die Tickets.

Daraus abgeleitet (Lesart, nicht einzeln gefragt):

- **Ablage:** `sessions:` im Frontmatter der `spec.md`, wie `sessions:` im Ticket und `epic:` in der `spec.md`. Ein Feature ohne `spec.md` bekommt eine mit Titel, Beschreibung und der Liste (wie beim Zuordnen eines Epics). Verknüpfen ergänzt nur, ohne den gelesenen Stand zu verlangen.
- **Wer sich verknüpfen lässt:** Nur Sessions, die noch an nichts hängen: oberste Sessions unter „Ohne Ticket“ oder „In anderer App“. Gezogen werden nur solche, die in keinem Feld stehen (app-rahmen/39: eine Session im Feld ist nicht ziehbar); für sie bleibt „Verknüpfen …“ an Kachel und Kopf. Lösen und Umhängen gibt es nicht, wie bei Tickets heute. Nachkommen bleiben unter ihrer startenden Session.
- **Ziehen:** auf die Überschrift eines Features oder die Zeile eines Tickets (auch „Feature › NN Titel“; das verknüpft mit dem Ticket). Features, die noch nicht im Baum stehen, gehen über den Dialog.
- **Überschrift:** Ein Feature mit eigenen Sessions zeigt immer seine Überschrift. Ohne eigene Sessions bleibt es bei „Feature › NN Titel“ für ein Feature mit nur einem Ticket.
- **Chip an Kachel und Kopf:** Eine Session am Feature zeigt den Namen des Features; ein Klick öffnet sein Board.
- **Gescheitert:** Scheitert die Verknüpfung mit dem Feature, merkt Minimap sie wie eine mit einem Ticket („nicht verknüpft“, „Erneut verknüpfen“).

## Abnahmekriterien

- [x] `Feature.sessions` liest `sessions:` aus dem Frontmatter der `spec.md`; der Vertrag trägt das Feld.
- [x] Eine Anfrage verknüpft eine Session mit einem Feature: ergänzt die Liste in der `spec.md` (auch wenn sie sich seit dem Lesen geändert hat) oder legt die `spec.md` an; andere Felder und der Text bleiben.
- [x] Der Session-Baum zeigt Sessions am Feature direkt unter seiner Überschrift vor den Tickets, mit „n beendet“, Suche und „braucht dich“ wie bei Tickets; eine Session an Ticket und Feature steht beim Ticket; Sessions über eine alte ID (`replaces`) finden ihr Feature.
- [x] Der Dialog „Verknüpfen …“ bietet je Feature, das nicht eingestellt ist, auch das Feature selbst an, auch ohne offenes Ticket.
- [x] „Neue Session“ im Board eines Features verknüpft die neue Session mit dem Feature, auch über „Mit Optionen …“.
- [x] Eine Session aus „Ohne Ticket“ oder „In anderer App“ lässt sich auf die Überschrift eines Features oder die Zeile eines Tickets im Baum ziehen und hängt danach dort; das Ziehen an den Rand eines Feldes bleibt, wie es war.
- [x] Der Chip an Kachel und Kopf zeigt für eine Session am Feature das Feature und öffnet sein Board; eine gescheiterte Verknüpfung mit einem Feature zeigt „nicht verknüpft“ mit „Erneut verknüpfen“.
- [x] Unit-Tests je Schicht (Leser, Schreiben, Baum, Dialog-Regeln, Chip); `GLOSSARY.md` (Session-Baum) und `docs/agents/issue-tracker.md` (Feld `sessions` der `spec.md`) nachgeführt.

## Comments

- 2026-12-10, angelegt aus dem Wunsch des Nutzers; Entscheidungen oben.
- 2026-12-10, umgesetzt (Branch `worktree-sessions-feature-link`). **Lesen:** `Feature.sessions` aus `sessions:` der `spec.md` (`featureInfo`), im Vertrag und in `sameWorkflow`. **Schreiben:** Anfrage `workflow.link-feature-session` (`linkFeatureSession` in `src/main/workflow/write-spec.ts`, reine Funktion `linkedSessionSpec` in `write-plan.ts`): `files.update` mit `create`, ohne `expect`. **Baum:** `placeRoots` legt Ticket vor Feature vor „Ohne Ticket“/„In anderer App“ (`ownerOf` mit `sessionLookup`, also auch über `replaces`); `featureNodes` setzt die eigenen Sessions (mit „n beendet“ unter `fold:f:<id>`) vor die Tickets. **Start:** `SessionLink = TicketLink | FeatureLink` durch `new-session`, `NewSessionState`, `DialogPreset.link`; `startBoardSession` übergibt `{ feature }`, auch bei „Mit Optionen …“. **Gescheitert:** `PendingLink.feature: true` mit dem Ordner des Features als `path`; `retryLink` löst ihn zum Feature auf. **Dialog:** je Gruppe „Feature selbst“ vor den Tickets; Enter nimmt den ersten Eintrag; „keines“ nur ohne laufendes Feature. **Chip:** Zustand `feature`, Klick öffnet das Board. **Ziehen:** `session-tree-link.ts` (Regeln), `use-tree-link-drag.ts` (Zug); unabhängig vom Ziehen an den Rand eines Feldes (`effectAllowed` `link`/`move`/`linkMove`). Texte de/en; `GLOSSARY.md` (Session-Baum), `docs/agents/issue-tracker.md` und die Kopien unter `src/shared/setup/content/` nachgeführt.
- Geprüft: `VITEST_MAX_WORKERS=4 npm run check`: Format, Typecheck, Lint, 537 Testdateien grün, Build und Budget grün; `quality` fand danach zwei unbenutzte Typ-Exporte (`FeatureLink`, `LinkTarget`), behoben, `npm run quality` danach ohne Befund. `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates` Exit 0 (`ticketLinkWritten` dafür in `ticketLinkAttempt` geteilt; Store- und Board-Tests danach grün). Zwei frühere Läufe von `npm run check` scheiterten nur an Zeitlimits der ESLint-Regeltests und an Workern, die nicht starteten (CPU 100 % durch andere Sessions); die betroffenen Tests liefen einzeln grün.
- Nicht geprüft: E2E (`npm run test:e2e`) und ein Blick in der laufenden App, auch nicht das echte Ziehen im Browser (nur happy-dom mit nachgebautem `DataTransfer`). `14-datei-neben-vollbild` erwartet für eine Session im Feld weiter `draggable="false"`; das gilt so.
- Offen, bewusst nicht gebaut: Lösen und Umhängen einer Verknüpfung (gibt es für Tickets auch nicht); eine Session an zwei Features steht beim ersten in der Reihenfolge der Features. Die Zuordnung der Kosten (`kosten/04`) kennt Sessions am Feature noch nicht.
