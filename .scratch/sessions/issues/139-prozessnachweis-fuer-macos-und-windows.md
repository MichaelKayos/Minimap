# 139: Der Prozessnachweis beim Klären gilt auch unter macOS und Windows

**What to build:** Auch unter macOS und Windows erkennt Minimap an Prozessnummer und Startzeit, ob der alte Terminal-Prozess einer unklaren Session noch läuft.

**Type:** bug

**Status:** needs-triage

Plan: [Paket 20](../../architecture/pakete/20-session-kern-zielbild.md) Schritt 2, [Session-Dienst](../../architecture/specs/session-dienst.md) · Entscheidungen 395, 399 · Gehört zu [108](108-fortsetzen-anhalten-und-klaeren-im-session-dienst.md)

**Gefunden in:** [Minimap-Fork #30](https://github.com/Luis85/Minimap-Fork/pull/30), am Code gelesen auf `894481b98c`. Darf ein eigener Pull Request nach #30 sein, fertig bevor Nutzer den Stand bekommen.

## Befund

`startOf` in `src/main/adapters/turn-process.ts` liefert nur unter Linux eine Startzeit. Unter macOS und Windows gilt ein noch laufender alter Prozess deshalb als `unknown`. Der Nutzer kann ihn dort nicht beenden, nur freigeben. Nach diesem Ja können zwei Prozesse in denselben Chat schreiben.

## Abnahmekriterien

- [ ] Läuft der alte Terminal-Prozess noch, erkennt Minimap ihn auf jedem System an Prozessnummer und Startzeit und bietet das Beenden an statt der Freigabe.
  - Prüfung: critical · `*.platform.test.ts` mit echtem Kindprozess; CI-Lauf je System genannt · manual
- [ ] Eine neu vergebene Prozessnummer bekommt nie ein Signal.
  - Prüfung: critical · Test je System mit abweichender Startzeit · manual
- [ ] Ist die Startzeit nicht lesbar, bleibt die Frage an den Nutzer und nennt das Risiko.
  - Prüfung: critical · Test ohne lesbare Startzeit; Wortlaut in beiden Sprachen · manual
- [ ] Die Abfrage hält den Hauptprozess nicht spürbar an.
  - Prüfung: standard · Messung je System, Ergebnis im Ticket · manual

## Comments
