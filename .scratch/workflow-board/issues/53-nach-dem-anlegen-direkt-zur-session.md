---
stage: verify
---

# 53: Nach dem Anlegen mit Session direkt zur Session

**What to build:** Wer ein Ticket, einen Bug oder ein Feature mit dem Haken „Session starten“ anlegt, landet gleich in der neuen Session im Vollbild. „Zurück“ führt ins Board mit dem neuen Ticket. Löst Kriterium 2 von 39 ab („Board bleibt sichtbar“).

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] „Neues Ticket“ und „Neuer Bug“ mit Haken: Die Session startet im Vollbild, mit Startschritten oder Fehler dort, wie jeder andere Start aus dem Board.
- [x] „Zurück“ (Strg/Cmd+Umschalt+G) aus dieser Session führt ins Board des Features, das neue Ticket ist offen und zeigt seine Session.
- [x] „Neues Feature“ mit Haken landet ebenfalls in der Session im Vollbild (war schon so, bleibt so).
- [x] Der Hintergrund-Start aus 39 ist entfernt: kein „Session startet …“ auf der Karte, kein „Erneut starten“ am Ticket, kein `startInBackground` im Renderer.
- [x] „Mit Optionen…“ und Alt+Klick öffnen weiter den Dialog „Neue Session“ statt zu starten.

## Comments

- Wunsch des Nutzers (9. Dezember 2026): „Wenn ich ein neues Feature oder ein neues Ticket anlege und beim Anlegen direkt eine Session starten lasse, möchte ich direkt zur Session gelangen.“
- Umsetzung: `openCreated` startet über `startTicketSession` ohne `stay`, also über `terminals.startNewSession` ins Vollbild. Entfernt: `stay`, `terminals.startInBackground` und `BackgroundStart`, `workflow.isStarting`/`setStarting`/`startingSessions`, `reportStartFailure` mit der Aktion `restart`, das Wort `starting` in `ticket-state.ts`/`cardState`/`TicketState.vue` und die Texte `workflow.startingSession` (de, en). Scheitert der Start, steht der Fehler im Vollbild wie bei jedem anderen Start.
- Der Feature-Weg (`startFeatureSession`) ging schon über `startNewSession`; der E2E-Fall „legt Feature und Ticket an, startet daraus eine Session …“ prüft das Vollbild und den Weg zurück ins Board.
- Geprüft unter Windows (9. Dezember 2026): `npm run check` und `npm run quality:change -- --base feature/new-areas-codebase-quality-session-templates` grün (keine neuen Befunde; die Styling- und Komplexitätsbefunde sind geerbt). E2E nur in der Stufe `fake` und nur die Fälle „merkt sich … zeigt die gestartete Session“ und „legt Feature und Ticket an …“, beide bestanden. Nicht unter macOS und Linux geprüft. Nicht von Hand im Fenster angesehen.
- Nach dem Merge mit PR20 (9. Dezember 2026): Der Start liegt jetzt in `stores/new-session.ts` (user-interface/02); `startInBackground` ist auch dort entfernt, `new-session.test.ts` prüft den Start an einem Ticket im Vollbild. `npm run check` unter Windows: nur noch Zeitüberschreitungen bei voller CPU durch parallele Testläufe anderer Projekte, einzeln laufen die Dateien grün. `quality:change` gegen PR20 ohne neue Befunde.
