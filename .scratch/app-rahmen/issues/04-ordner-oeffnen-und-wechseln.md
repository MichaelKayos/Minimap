# 04: Ordner öffnen und wechseln

**Früher:** `session-app/39`

**What to build:** Die Startseite schließt sich, sobald eine **Umgebung** offen ist. Im Umgebungs-Fenster wechselt der Nutzer den Ordner über den Button „Ordner wechseln“. [Spezifikation](../../sessions/specs/session-app.md) Abschnitt 5.1 und 5.2.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Nach der Wahl eines Ordners auf der Startseite öffnet sich das Umgebungs-Fenster, und die Startseite schließt sich
- [x] Dasselbe gilt für den Klick auf eine Karte
- [x] Bricht der Nutzer die Wahl ab oder lässt sich der Ordner nicht öffnen, bleibt die Startseite offen; bei einem Fehler erscheint eine Meldung
- [x] Das Umgebungs-Fenster hat einen Button „Ordner wechseln“; er öffnet direkt die Ordnerauswahl des Systems, nicht die Startseite
- [x] Nach der Wahl öffnet sich die neue Umgebung, und das bisherige Fenster schließt sich
- [x] Bei Abbruch oder wenn sich der Ordner nicht öffnen lässt, bleibt das bisherige Fenster offen; bei einem Fehler erscheint eine Meldung
- [x] Wird der Ordner des eigenen Fensters erneut gewählt, passiert nichts
- [x] Ist die gewählte Umgebung schon offen, kommt ihr Fenster nach vorn, und das Fenster, von dem man kommt (Startseite oder Umgebung), schließt sich
- [x] Kein Wechsel beendet Sessions: Die App trennt nur ihre eigenen `attach`-Prozesse, die Sessions laufen im Hintergrund weiter; keine Rückfrage
- [x] File → Startseite führt weiterhin zur Startseite; von dort lässt sich eine weitere Umgebung öffnen, ohne offene Umgebungen zu schließen
- [x] Nach dem Schließen der letzten Umgebung öffnet sich die Startseite nicht von selbst; über das Dock oder das Menü kommt sie zurück
- [x] Betroffene Ende-zu-Ende-Tests sind angepasst

## Comments

**Beim Bau entschieden:**

- „Lässt sich nicht öffnen“ gilt auch für Ordner ohne Lese- oder Zugriffsrecht.
- Je Fenster gibt es nur eine Ordnerauswahl zugleich.
- „Ordner wechseln“ steht links über dem Explorer und ist so auch im Vollbild zu sehen.

**Geprüft** mit nachgebautem `claude`: Beim Wechsel endet das eigene `attach`, ohne `claude stop`. Ein laufender Start läuft nach dem Wechsel zu Ende.

**Offene Fälle beim Wechsel mitten in einem Vorgang.** Das Schließen von Hand verhielt sich schon vorher so, der Wechsel macht es nur leichter erreichbar. Außer beim Start sind die Fälle nur am Code geprüft.

- **Start:** Scheitert er nach dem Wechsel, erfährt man es nicht, und die Eingabe aus dem Dialog ist weg. Das neue Fenster hängt seine Terminals erst an, wenn der Start zu Ende ist (`mayAttach`).
- **Fortsetzen:** Ein Fehler geht ebenso verloren. Bis es fertig ist, hängt auch das neue Fenster nichts an. Wer die alte Umgebung gleich wieder öffnet, sieht bei „Fortsetzen“ so lange keine Wirkung.
- **Beenden:** Ein laufendes `claude stop` läuft weiter. Kam die Rückfrage noch nicht, erscheint sie danach ohne Fenster, und „Beenden“ gilt weiterhin. Auch eine Fehlermeldung erscheint ohne Fenster.
- **Cmd+Q:** Nach dem Wechsel zählen die Sessions der alten Umgebung nicht mehr, wie in Spezifikation 9.7. Ein noch laufender Start zählt nicht.

### Beim Abschluss nachgetragen (2026-12-01)

- Der echte Ordner-Dialog ist ungeprüft; die Tests ersetzen ihn.
