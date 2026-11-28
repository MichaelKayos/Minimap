# 29: Übernehmen

**What to build:** Eine Session, die in einem fremden Terminal läuft, holt der Nutzer in die App: Er tippt dort `/bg`, die App hängt sich danach selbst an. [Spezifikation](../spec.md) Abschnitt 9.2 und 9.6.

**Blocked by:** 23 (Session im Vollbild bedienen), 27 (Leseansicht)

**Status:** ready-for-agent

- [ ] Knopf „Übernehmen“ in der Leseansicht bei Ort *Terminal*
- [ ] Der Knopf öffnet einen Hinweis: im anderen Terminal `/bg` tippen oder `←` bei leerer Eingabe; mit Kopier-Knopf und „Abbrechen“
- [ ] Sobald der Ort *Hintergrund* meldet, hängt sich die App automatisch mit `claude attach <id>` an (auch ohne offenen Hinweis, wie in Ticket 24)
- [ ] Sessions aus der Claude-Desktop-App oder aus VS Code: kein „Übernehmen“, dafür ein kurzer Hinweis, warum
- [ ] Abschnitt 11 geklärt und im Ticket notiert: Erscheinen Desktop- und VS-Code-Sessions in `claude agents --json` als `interactive`, und woran erkennt die App sie?
