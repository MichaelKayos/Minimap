# 23: Session im Vollbild bedienen

**What to build:** Klick auf eine Kachel mit Ort *Hintergrund* hängt die App an die Session an und zeigt sie im **Vollbild** als echtes Terminal, das man bedienen kann wie `claude` selbst. Der Ort wird dann *App*. [Spezifikation](../spec.md) Abschnitt 3.1, 5.4, 9.1, 9.4 und 9.6.

**Blocked by:** 22 (Status und Ort live)

**Status:** ready-for-agent

- [ ] Klick startet `claude attach <id>` in einem node-pty-Prozess (Login-Shell), angezeigt mit xterm.js (WebGL, anklickbare Links, Größenanpassung); kein Zwischendialog
- [ ] Das Terminal füllt den Hauptbereich, der Explorer bleibt links
- [ ] Kopfzeile mit Statusstreifen: ◀ Raster, Titel, Status, Model, Zahl der Subagents, Wechsel-Kästchen für die anderen Sessions
- [ ] ◀ und Esc führen zurück ins Raster; die Session bleibt angehängt; kein Knopf „Schließen“
- [ ] Jede Session ist höchstens einmal offen; ein zweiter Klick springt zur offenen Session
- [ ] Schließt das Fenster oder die App, beendet die App nur ihre eigenen `attach`-Prozesse, ohne Rückfrage; die Sessions laufen weiter (Ort *Hintergrund*)
- [ ] Abschnitt 11 ausprobiert und im Ticket notiert: Verhält sich `claude attach` wie direktes `claude` (Scrollen, Größenänderung)? Kann sich ein zweites Terminal gleichzeitig anhängen?
