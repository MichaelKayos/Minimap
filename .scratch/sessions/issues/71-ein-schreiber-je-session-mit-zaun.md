# 71: Ein Schreiber je Session mit Zaun

**What to build:** Das Register vergibt je Session höchstens eine Schreibreservierung an einen Aufrufer und weist jeden zweiten Schreiber mit einem geschlossenen Grund ab oder merkt ihn vor.

**Type:** task

**Blocked by:** 69

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 5 · Entscheidungen 74, 168, 204, 201

**Anforderungen:** A24

Ein Gerät kommt erst mit Schritt 11 ans Tor und zählt bei der Reservierung wie der Besitzer (E168). Fenster und Geräte sind in einer Session derselbe Schreiber, zwei Geräte ebenso (E201); die Fälle je Halter, Rufendem und Operation stehen in ADR `0054`, „Fenster und Gerät in derselben Session“, und agenten-zugriff/60 und agenten-zugriff/61 prüfen sie. Dieses Ticket baut das Register so, dass „derselbe Schreiber“ eine Frage an eine Funktion ist und kein Vergleich von Art und Kennung; die Art `device` selbst kommt mit agenten-zugriff/49.

## Abnahmekriterien

- [ ] Jede Vergabe erhöht einen Zähler am Eintrag (`fence`); ein Aufruf mit altem Zähler wird abgewiesen.
  - Prüfung: critical · Test mit zwei Vergaben und einem Aufruf mit altem Zähler · manual
- [ ] Derselbe Aufrufer in einer nativen Session wird vorgemerkt und nach dem Turn zugestellt; jeder andere Aufrufer bekommt `session-busy`. Nichts wird still verworfen. Fenster und gekoppelte Geräte gelten dabei als derselbe Aufrufer, der Besitzer (E168, E201): Ob Halter und Rufender derselbe Schreiber sind, entscheidet eine Funktion des Registers, nicht der Vergleich von Art und Kennung.
  - Prüfung: critical · Test je Fall; Test der Funktion mit zwei verschiedenen Aufrufern, die als derselbe Schreiber gelten: Der zweite wird vorgemerkt, nicht abgewiesen · manual
- [ ] Ein Aufrufer der Art `owner` unterbricht jeden Lauf und übernimmt damit die Reservierung. Ein gekoppeltes Gerät unterbricht wie der Besitzer, wenn es „Zusatzrechte“ oder „Sessions starten“ hat (E168); das Recht prüft das Tor, nicht das Register.
  - Prüfung: standard · Test: Unterbrechen eines Laufs, den ein Agent hält · manual
- [ ] Es gibt genau eine Instanz der Schreibreservierungen im Prozess; die Vorgabeargumente in `src/main/sessions/native-sessions.ts` und `src/main/terminal/terminal-ownership.ts`, die sonst eine eigene Instanz erzeugen, entfallen.
  - Prüfung: review · Test im Zusammenbau: eine Instanz · manual
- [ ] `nextAccess` bleibt der Schiedsrichter im Weg der Terminals.
  - Prüfung: standard · Bestehende Tests von `src/shared/sessions/session-access.ts` laufen · manual
- [ ] Tasten des Nutzers, die zwischen dem Einfügen und dem Enter eines automatischen Auftrags an dasselbe PTY gehen, werden vorgemerkt und nach dem Enter in ihrer Reihenfolge zugestellt (E204); heute verwirft `nextAccess` sie still (`src/shared/sessions/session-access.ts`, Zweig `typing … === 'prompt'`).
  - Prüfung: standard · Unit-Test am Reducer: Tasten während `prompt` kommen nach dem Enter an, keine geht verloren · manual

## Comments
