# 14: Merken, wenn eine Session dich braucht

**What to build:** Wechselt eine Session auf *braucht dich*, während Minimap nicht vorn ist, sieht der Nutzer das in der Taskleiste. Befund U2, Entscheidung F-6.

1. **Taskleiste:** Wechselt eine Session eines Fensters auf *braucht dich* und das Fenster hat keinen Fokus, blinkt dessen Knopf (`flashFrame(true)`), bis das Fenster Fokus bekommt. Unter macOS springt das Dock-Symbol einmal (`app.dock.bounce('informational')`) und trägt die Zahl als Plakette.
2. **Zahl im Titel:** „(2) test – Minimap“. Ohne wartende Sessions „test – Minimap“. Heute steht nur der Ordnername da (U15).
3. **Überlagertes Symbol** unter Windows (`setOverlayIcon`) mit einem Punkt in der Farbe des Status, solange mindestens eine Session wartet.
4. Nur der Wechsel **auf** *braucht dich* löst aus, nicht jede Abfrage des Status. Als reine Funktion über alten und neuen Stand, getestet.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Unit-Tests: Wechsel auf *braucht dich* löst einmal aus, gleichbleibender Status nicht, Fenster mit Fokus nicht
- [ ] E2E: Titel zeigt die Zahl und verliert sie wieder
- [ ] Mit echtem `claude`: Session eine Rückfrage stellen lassen, anderes Programm vorn. Knopf in der Taskleiste blinkt, Symbol trägt den Punkt, beides endet beim Wechsel zu Minimap
- [ ] Unter macOS nicht geprüft: steht unter „Comments“

## Comments

- Eine System-Benachrichtigung (Toast) kommt erst mit einer Einstellung dafür und ist nicht Teil dieses Tickets.
