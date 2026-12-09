# 37: Beenden: Weg ohne Rückfrage, Abmelden vom System, keine Fenster während der Schritte

**What to build:** Beenden: Weg ohne Rückfrage, Abmelden vom System, keine Fenster während der Schritte.

**Type:** bug

**Blocked by:** technik/163

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 1.3. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Was passiert

Beenden: Weg ohne Rückfrage, Abmelden vom System, keine Fenster während der Schritte. Belege im Review, Abschnitt laut Bezug unten.

## Entwurf

Bezug: Review 3.3. **Was:** (a) Ist keine Umgebung offen und kein Stoppen im Gang, hält `before-quit` nichts an. (b) `second-instance` und `activate` öffnen kein Fenster, solange das Beenden läuft. (c) Die Phase `allowed` fällt nach einer Frist auf `idle` zurück, wenn `will-quit` ausbleibt. (d) Ein Fehler in `compose` vor `whenReady` endet mit Meldung und `exit(1)`. (e) Abmelden und Herunterfahren unter Windows (`query-session-end`, `session-end`; Doku von Electron 45 lesen) laufen in denselben Ablauf.

## Abnahmekriterien

- [ ] Je Punkt (a) bis (d) ein Unit-Test am Ablauf, der vorher scheitert.
- [ ] (e): Verhalten in der Doku belegt und umgesetzt; unter Windows und macOS nicht geprüft, das steht als offenes Kriterium für einen Menschen.
- [ ] macOS: „Abmelden wird nicht mehr abgebrochen, wenn nichts offen ist“ bleibt offen für einen Mac.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.
