---
stage: verify
---
# 08: Session mit Datei aus dem Explorer

**What to build:** Das Kontextmenü einer Datei im Explorer bekommt „Neue Session mit Datei…“: Es öffnet die Vorlagenauswahl (Vorlagen für `session` plus „Keine Vorlage“) und danach den Dialog „Neue Session“ mit der Datei im Prompt.

**Type:** task

**Blocked by:** 07

**Status:** claimed

## Abnahmekriterien

- [x] Rechtsklick auf eine Datei im Explorer zeigt „Neue Session mit Datei…“ (de/en); auf Ordnern erscheint der Eintrag nicht.
- [x] Der Eintrag öffnet die Vorlagenauswahl mit den Vorlagen des Einstiegs `session` und „Keine Vorlage“ an erster Stelle, mit Vorschau des fertigen Prompts.
- [x] „Weiter“ öffnet den Dialog „Neue Session“ mit dem Prompt: die Datei als Erwähnung (`@pfad`, wie beim Ziehen auf „Neue Session“) am Anfang, oder an der Stelle von `{{datei}}`/`{{file}}`, wenn die Vorlage den Platzhalter nutzt. Ordner, Worktree und Modell bleiben wählbar.
- [x] Tests decken den Menüeintrag (nur Dateien), das Einsetzen der Datei mit und ohne Platzhalter und „Keine Vorlage“ ab.

## Comments

- Wunsch des Nutzers (2026-12-07): eine Datei per Rechtsklick an eine neue Session hängen und dabei eine Vorlage wählen können. Entschieden: Vorlagen des Einstiegs `session` wiederverwenden, ein einziger Menüeintrag, der immer die Auswahl öffnet.

Umgesetzt (Commit „Session mit Datei aus dem Explorer (Ticket 08)“). Geprüft: `npm run typecheck`, `npm run lint`, `npm test` laufen durch. E2E, Stufe „fake“ (`node tests/e2e/run.mjs --stage=fake`, Build nach dem Commit zu Ticket 08): 134 bestanden, 2 gescheitert. Gescheitert waren der bekannte wacklige Zwischenablage-Fall („zeigt den Befehl zum Kopieren …“) und eine Prüfung im neuen Fall zu Ticket 08 (`toHaveValue` schneidet das Leerzeichen am Ende ab, jetzt über `getValue` geprüft). Danach liefen einzeln (`MINIMAP_E2E_GREP`) die Fälle zu session-templates/06, /07 und /08 und der Zwischenablage-Fall durch (4 bestanden). Die Stufen „real“, „sprache“ und „englisch“ wurden nicht gestartet.

Neue Tests: `src/main/explorer/entry-menu.test.ts` (Eintrag nur, wenn angeboten, gleich nach „In Session einfügen“; Ordner ohne ihn; Klick ruft die richtige Aktion), `terminals.test.ts` (angeboten nur für eine Datei im Explorer mit Erwähnung, nicht für Ordner, nicht erwähnbare Namen und die Kopfzeile der Vorschau; die Wahl öffnet die Auswahl mit Pfad und Erwähnung des gezeigten Menüs, ein anderer Pfad oder ein verbrauchtes Menü nicht), `session-start.test.ts` (Datei an der Stelle von `{{datei}}`/`{{file}}`, sonst am Anfang mit Leerzeile; „Keine Vorlage“ = nur die Erwähnung), `explorer.test.ts` (Vertrag verlangt `newSession`). Im e2e „öffnet über „Neue Session mit Datei…“ Vorlagen und den Dialog mit der Datei im Prompt“ über das echte native Menü (abgefangenes `popup`, wie die übrigen Menü-Fälle): Eintrag bei README.md, nicht bei `docs`; „Keine Vorlage“ zuerst und vorgewählt mit `@"Meine Notiz (alt).md" `; „Idee zu Feature“ mit der Erwähnung am Anfang; „Grilling ohne Ticket“ mit ihr hinter `/grilling`; Esc; „Weiter“ mit „Recherche ohne Ticket“ öffnet „Neue Session“ mit `/research @README.md …` und wählbarem Startordner und Modell; „Weiter“ ohne Vorlage ergibt `@README.md `.

Entscheidungen:
- Der Eintrag steht gleich nach „In Session einfügen“. Er fehlt bei Ordnern und bei Dateien, deren Name sich nicht erwähnen lässt (dieselbe Regel wie beim Ziehen, `entryMention`), statt gesperrt dazustehen.
- Nur im Explorer: Das gleiche Menü über ⋯ in der Kopfzeile der Vorschau bleibt ohne den Eintrag (das Ticket nennt den Explorer; der bestehende e2e-Fall prüft die Liste dort genau).
- Die Oberfläche sagt dem Hauptprozess mit `newSession` im Vertrag `explorer.showMenu`, ob der Eintrag erscheint; gewählt kommt nur der Pfad über das neue Ereignis `explorer.newSessionChosen` zurück, die Erwähnung bleibt in der Oberfläche (wie bei „In Session einfügen“).
- Die Einträge des Menüs bauen jetzt in `src/main/explorer/entry-menu.ts` (rein, ohne Electron), `context-menu.ts` gibt nur die Aktionen hinein.
- Die Erwähnung ist genau die beim Ziehen (`@pfad`, mit Anführungszeichen bei Leerraum). Ohne Vorlage steht sie mit einem Leerzeichen dahinter da (wie beim Ziehen ins Terminal), zum Weiterschreiben; mit einer Vorlage ohne Platzhalter steht sie am Anfang, durch eine Leerzeile vom Text getrennt.
- „Keine Vorlage“ ist in der Auswahl eine Vorlage mit leerem Prompt und der leeren ID `NO_TEMPLATE_ID` (eine echte Vorlage hat nie eine leere ID), ohne Marken „Standard“/Herkunft; die Vorschau sagt „Ohne Vorlage: Der Prompt nennt nur die Datei.“ Der Satz unter dem Titel nennt die Datei.

Bekannte Grenze: Der Pfad ist relativ zum geöffneten Ordner, wie beim Ziehen. Wählt man in „Neue Session“ einen anderen Startordner oder Worktree, zeigt die Erwähnung dort womöglich nicht auf die Datei.

Nicht geprüft:
- Die laufende App außerhalb des e2e; mit einem echten `claude`.
- Unter macOS und Linux (nur Windows im e2e).
- Offen (2026-12-07, Hinweis aus dateien/24, PR #26): Der Explorer bekommt dort Mehrfachauswahl; das Kontextmenü kennt dann `targets`. „Neue Session mit Datei…“ nimmt bisher nur die angeklickte Datei. Entschieden: alle markierten Dateien als Erwähnungen (`@a @b …`) einsetzen; umgesetzt in Ticket 10, sobald dateien/24 da ist. Wer als Zweites merged, verdrahtet `targets`; die Menüeinträge stehen seit diesem Ticket in `src/main/explorer/entry-menu.ts`.
