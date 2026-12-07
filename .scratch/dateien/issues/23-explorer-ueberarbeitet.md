# 23: Explorer überarbeitet: Tastatur im Baum, Ziehen auffindbar, Ordner wechseln unten

**Früher:** `session-app/60`

**What to build:** Der Explorer links führt von oben nach unten vom Häufigen zum Seltenen (Suche, Baum, dann Ordner wechseln), lässt sich im Baum vollständig mit der Tastatur bedienen und zeigt, dass Dateien sich in eine Session oder ein Ticket ziehen lassen.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] „Ordner wechseln“ steht unten im Explorer (Fußleiste mit Linie oben), nicht mehr zwischen „Datei suchen“ und dem Baum; auf die Suche folgt direkt der Ordnername als Wurzel des Baums. Text und Tooltip mit Kürzel bleiben.
- [x] Tippen im Baum springt zum ersten Eintrag, dessen Name so anfängt (Wort bis 700 ms Pause); derselbe Buchstabe mehrmals springt zum nächsten passenden Eintrag; mitten im Tippen gehört das Leerzeichen zum Namen, sonst klappt es auf oder öffnet wie bisher.
- [x] Bild auf/ab bewegen den Cursor um eine Seite im Baum.
- [x] Öffnet der Explorer im schmalen Fenster als Schublade, steht der Fokus gleich im Baum (`[role="tree"]`), nicht auf der Schublade selbst: Pfeiltasten und Tippen wirken sofort.
- [x] Unten im Explorer steht „Dateien in eine offene Session oder ein Ticket ziehen.“, bis zum ersten Ziehen aus dem Baum (gemerkt im `localStorage` unter `minimap.explorer.drag-hint-seen`).
- [x] Versteckte Einträge (Punkt im Namen oder in einem Ordner darüber) sagen es nicht nur mit der Farbe: Ihr Tooltip nennt sie „Versteckt“. Der Tooltip anderer Einträge bleibt genau der Pfad.
- [x] Die Fußzeile der Dateisuche nennt auch „Esc schließen“.
- [x] Texte deutsch und englisch in `src/shared/i18n/{de,en}/files.ts`; `docs/user-flows.md` (Abläufe 3 und 16) nachgezogen.
- [ ] Im Fenster geprüft (macOS und Windows), breit und schmal, mit Bildschirmleser im Baum.
- [x] E2E angepasst (siehe Comments).

## Comments

- Aus der UI/UX-Prüfung (Impeccable critique und polish), 7. Dezember 2026; nicht im Fenster geprüft.
- Typecheck, ESLint und Vitest grün; E2E nicht gelaufen. Bricht voraussichtlich: der Fall „hält den Tastaturfokus im schmalen Explorer …“ erwartet `#environment-explorer` fokussiert, jetzt ist es `#environment-explorer [role="tree"]` (beide `toBeFocused`). Die Bilder mit Explorer ändern sich (Fußleiste mit Hinweis und „Ordner wechseln“).
- Offen (Entscheidung): Git-Zustand im Baum (ignoriert, geändert, neu) zeigt der Explorer gar nicht. Das wäre eine neue Fähigkeit mit Daten aus dem Hauptprozess, kein Feinschliff; falls gewünscht, mit Wort oder Buchstabe neben der Farbe (etwa „M“, „U“), nie nur farbig.
- Offen: Der Hinweis „Ordner ist leer“ / „Ordner nicht lesbar“ unter einem aufgeklappten Ordner wird nicht vorgelesen (Zeile mit `role="none"` im Baum mit `aria-activedescendant`).
- Offen: „Alle zuklappen“ ist auch aktiv, wenn nichts aufgeklappt ist; braucht eine kleine Ableitung im Explorer-Store.
- E2E angepasst und um Tipp-Sprung, Fußzeile, Bild auf und Bild ab sowie den Hinweis zum Ziehen erweitert (7. Dezember 2026, Linux).
