# 13: Fragen des Orchestrators (Journey G)

**What to build:** Der Orchestrator des Autopilots fragt über die Inbox; Minimap hält seine Session an und setzt sie mit der Antwort per `claude --bg --resume` fort.

**Type:** task

**Blocked by:** 09, 11, always-on-agents/04

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q5, Q16, MI-19. Clickdummy: [`prototype/agent-inbox/`](../prototype/agent-inbox/README.md)

## Abnahmekriterien

- [ ] Schreibt der Orchestrator eine `question`, erscheint sie als Attention-Item; die freie Session wird angehalten (Q16).
- [ ] Die Antwort setzt genau diese Session mit `claude --bg --resume <id> "<Antwort>"` fort; das Ticket gilt bis dahin als wartend, nicht als *hängengeblieben* (MI-19).
- [ ] Der Dialog „Autopilot“ zeigt das Ticket als *braucht dich* mit „Zur Frage“.
- [x] e2e mit Ersatz-`claude`: Frage, Antwort, Session läuft weiter.

## Comments

- PR20 enthält keinen Autopilot-Wächter, Laufdatenspeicher und keinen Dialog „Autopilot“. Der geprüfte Stand in feature/always-on-agents (47267256) liefert createRunsStore.runs/update, eine Session-ID pro Lauf und das offene Ergebnis needs-you. Der dortige Abgleich stuft gestoppte Sessions derzeit als hängengeblieben ein. Eine spätere Einbindung muss die vertrauenswürdige Zuordnung zur Frage beim Lauf speichern, die Haltephasen offen lassen und die vorhandene Inbox-Verknüpfung im Dialog anzeigen. Der fremde Branch wurde nicht gemergt.
- Der optionale Port verknüpft einen bekannten Lauf mit Ticket, Checkout, Session und Frage. Nur mit entsprechender Autorität, reserviertem Hintergrundzugang und bestätigtem Stopp setzt er dieselbe Session fort. Die Antwort wird aus einer ausdrücklichen Nutzeraktion vorgemerkt und muss als passende, dauerhafte Antwortdatei vorliegen. Ohne Autopilot-Port bleiben Fragen in PR20 les- und beantwortbar, ohne einen Prozess anzuhalten oder fortzusetzen.
- Unit- und E2E-Fälle verwenden einen Laufdatenspeicher und Claude als Ersatzteile. Ein echter Hintergrund-Resume mit Antwort bleibt gemäß Spike 03 unbestätigt.
- Der erste integrierte Lauf von `npm run check` endete bei der Typprüfung. `tests/fakes/autopilot-questions.ts(22,46): error TS2769: No overload matches this call.` Valibot leitete für die ID-Transformation `unknown` als Eingabetyp ab. Folgefehler bei `(48,11): error TS2322`: `Type 'unknown' is not assignable to type 'AttachId | undefined'.` Die Transformation nimmt jetzt ausdrücklich einen `string` an.

- Der integrierte ESLint-Lauf meldete im Phasenwechsel drei fehlende Fälle (resuming, resumed, uncertain). Die drei Phasen sind jetzt ausdrücklich ohne weitere Aktion behandelt.

- Der gezielte Fake-Lauf wartete zu lange auf die Übergabe. Das Testprofil meldet den freien Orchestrator erst nach dem Öffnen der Inbox, damit das Session-Raster ihn vorher nicht anhängt. Die beiden Wartebedingungen melden nun getrennt Anhalten und Fortsetzen.
- Der wiederholte Fake-E2E blieb bei „Der freie Orchestrator hielt nicht an.“ stehen. Das Raster hatte zuvor für die gemeinsam verwendete Session `00000000-0000-4000-8000-000000000001` ein erfolgloses Anhängen gemeldet („Keine kurze ID“). Der Fall verwendet jetzt eine eigene Session mit Transkript und kanonischem Arbeitsordner. Die Ersatz-CLI meldet den abgeschlossenen Turn als `state: done` ohne `status: idle`, sodass der bestehende Prüfpfad die freie Session erkennt. Der gezielte Fake-Lauf bestand auf Windows (1/1). Er prüft Halten, die verknüpfte Frage, die Antwort als einzelnes CLI-Argument und die fortgesetzte Session.

- Journey G mit gezielt injiziertem Ersatz für den Autopilot-Laufbestand bestanden. Der produktive Wächter und sein Dialog liegen auf dem separaten Autopilot-Branch; ihr Anschluss bleibt offen.

- Nachprüfung auf `427124dc`: Fake-E2E 44 hielt den bekannten Ersatzlauf an, übergab die Antwort ohne Konfigurationsflags und bestätigte dieselbe Session (`run-n1VuMQ`). Ein gesonderter Live-Lauf bestätigte denselben UUID-Pfad im gebauten Adapter. Die produktive Laufanbindung und „Zur Frage“ im Autopilot-Dialog hängen weiterhin von `always-on-agents/04` ab.

- Nach dem Zusammenführen mit PR20 bestand der gezielte Fake-Lauf (`run-kaXUJO`). Im gemeinsamen Lauf (`run-5KAaXJ`) blieb der Lauf auf `active`, während der Renderer die Hintergrundsession automatisch anzuhängen versuchte. `syncWithSessions` meldet Hintergrundsessions auch bei ausgeblendetem Raster zum Anhängen an. Reserviert das Terminal den Zugang zuerst, lässt die Autopilot-Lease den Lauf bewusst unangetastet. Beim Anschluss des produktiven Wächters muss die Reservierung für bekannte freie Orchestrator-Sessions mit dem automatischen Anhängen abgestimmt werden.
