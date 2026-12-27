# 34: Merken, wenn eine Session dich braucht

**Früher:** `feinschliff/14`

**What to build:** Wechselt eine Session auf *braucht dich*, während Minimap nicht vorn ist, sieht der Nutzer das in der Taskleiste. Befund U2, Entscheidung F-6.

1. **Taskleiste:** Wechselt eine Session eines Fensters auf *braucht dich* und das Fenster hat keinen Fokus, blinkt dessen Knopf (`flashFrame(true)`), bis das Fenster Fokus bekommt. Unter macOS springt das Dock-Symbol einmal (`app.dock.bounce('informational')`) und trägt die Zahl als Plakette.
2. **Zahl im Titel:** „(2) test – Minimap“. Ohne wartende Sessions „test – Minimap“. Heute steht nur der Ordnername da (U15).
3. **Überlagertes Symbol** unter Windows (`setOverlayIcon`) mit einem Punkt in der Farbe des Status, solange mindestens eine Session wartet.
4. Nur der Wechsel **auf** *braucht dich* löst aus, nicht jede Abfrage des Status. Als reine Funktion über alten und neuen Stand, getestet.

**Blocked by:** None (can start immediately)

**Status:** ready-for-human — Luis entscheidet, ob der Punkt schon beim Wechsel zu Minimap gehen soll (heute: erst, wenn keine Session mehr wartet, wie Punkt 3 sagt).

- [x] Unit-Tests: Wechsel auf *braucht dich* löst einmal aus, gleichbleibender Status nicht, Fenster mit Fokus nicht
- [x] E2E: Titel zeigt die Zahl und verliert sie wieder
- [ ] Mit echtem `claude`: Session eine Rückfrage stellen lassen, anderes Programm vorn. Knopf in der Taskleiste blinkt, Symbol trägt den Punkt, beides endet beim Wechsel zu Minimap
- [x] Unter macOS nicht geprüft: steht unter „Comments“

## Comments

- **Unter macOS nicht geprüft.** Dock-Sprung und Plakette (`app.dock.bounce`, `setBadge`) laufen nur über den Wert `signalsFor('darwin')`; kein Zweig im Code, aber auf keinem Mac ausgeführt. `adapters/platform/darwin*.ts` nicht angefasst.
- Umsetzung: `src/main/attention.ts` (reine Entscheidung `attentionOf`, Titel, Zeichen je System als Wert, Punkt als Bitmap), `src/main/attention-window.ts` (Fenster/Taskleiste/Dock), aufgerufen nach jeder neuen Session-Liste in `sessions/index.ts`. Die erste Abfrage eines Fensters löst nichts aus: was beim Öffnen schon wartet, blinkt nicht. Archivierte Sessions zählen nicht.
- Gezählt wird je Fenster (Umgebung); die Dock-Plakette summiert alle offenen Fenster.
- Mit echtem `claude` in D:\Projects\test geprüft (Windows 11): Session per AskUserQuestion fragen lassen, Terminal vorn → Titel „(1) test – Minimap“, Knopf blinkt und bleibt danach hervorgehoben (Log `attention.alert`), Punkt am Symbol. Wechsel zu Minimap → Blinken/Hervorhebung endet, Titel und Punkt bleiben. Session beendet → Titel „test – Minimap“, Punkt weg.
- **Abweichung** vom dritten Haken: Der Punkt endet nicht beim Wechsel zu Minimap, sondern wenn keine Session mehr wartet. Grund: Punkt 3 des Tickets („solange mindestens eine Session wartet“) widerspricht dem Haken; Punkt 3 trägt die Information, der Haken nur das Blinken. Darum der Haken offen.
- `logInfo('attention.alert')` bleibt: eine Zeile je Auslösung, hilft bei „hat nicht geblinkt“.

- Eine System-Benachrichtigung (Toast) kommt erst mit einer Einstellung dafür und ist nicht Teil dieses Tickets.
- Gebündelt (6. Dezember 2026): Die Prüfung unter Windows ist Teil der [Windows-Abnahme in einer Sitzung](../../testarchitektur/issues/09-windows-abnahme-in-einer-sitzung.md) und wird hier abgehakt.
- Gebündelt (6. Dezember 2026): Die Prüfung unter macOS ist Teil der [macOS-Abnahme in einer Sitzung](../../testarchitektur/issues/10-macos-abnahme-in-einer-sitzung.md) und wird hier abgehakt.
