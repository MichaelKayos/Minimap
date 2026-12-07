---
stage: verify
---

# 21: Session Grid, Session Cards UI/UX Improvements

**What to build:** use impeccable to improve everything sessions related

**Type:** task

**Status:** claimed

## Abnahmekriterien

Kacheln:

- [x] Die letzte Nachricht steht auf jeder Kachel über der dunklen Fläche, mit und ohne Live-Terminal. In der Fläche stehen nur noch Hinweise zum Ort und der Verlauf (F1).
- [x] Der Titel einer Kachel ist einzeilig und endet bei Überlänge mit „…“. Der volle Titel steht im Tooltip und im Namen für Screenreader. In einer Rasterzeile beginnen die Statuszeilen aller Kacheln auf derselben Höhe (F2).
- [x] Model und Zeit in der Statuszeile sind durch „·“ getrennt (F13).
- [x] Subagents auf der Kachel und in der Zeile der Leseansicht sind als einzelne Einträge erkennbar: sichtbarer Abstand, Punkt vor dem Zustand. Ein fertiger Subagent ist gedämpft, nicht grün (F6, F7).
- [x] Gesperrte Knöpfe „Umbenennen“ und „Beenden“ auf der Kachel erscheinen erst unter der Maus oder mit dem Fokus, wie „Verknüpfen“. Der Grund steht weiter im Tooltip (F11).
- [x] Gesperrte Bedienelemente der Session-Ansichten haben 48 % Deckkraft wie `.button:disabled` (F12).
- [x] Relative Zeitangaben („jetzt“, „vor 5 Min.“) gehen spätestens nach einer Minute weiter, auch ohne Änderung an der Session (F8).
- [x] Nur Kacheln mit „braucht dich“ atmen. Laufende Kacheln behalten den blauen Rahmen ohne Atmen. Atmende Rahmen gehen im selben Takt, und der Takt in Code und `DESIGN.md` ist derselbe (Q1, F9, F10).
- [x] Auf einer Live-Kachel mit „braucht dich“ steht die wartende Frage auf bis zu zwei Zeilen. Alle anderen Live-Kacheln behalten eine Zeile (Q2).
- [x] Der Hinweis „Im Terminal /bg tippen …“ steht einmal über dem Raster, sobald eine Session im Terminal läuft, statt auf jeder dieser Kacheln. Die Kachel sagt weiter, dass die Session im Terminal läuft (Q4, offen aus `sessions/40`).

Kopf des Rasters:

- [x] Ist ein Statusfilter aktiv, steht hinter den Zählern „Alle zeigen“. Esc im Raster hebt den Filter auf (F14).
- [x] Die Zähler sind grammatisch richtig („1 braucht dich“, „2 brauchen dich“, „1 läuft“, „3 laufen“), auf Deutsch und Englisch (F15).
- [x] Erscheint oder verschwindet die Scrollleiste, verschiebt sich das Raster nicht seitlich (F27).

Kopfzeile im Vollbild:

- [x] Der Status steht überall als 7-px-Punkt mit Wort: Kachel, Kopfzeile, Umschalter (statt „!“) und „Daneben“ (F4, Q7).
- [x] Der Umschalter ordnet wie das Raster: braucht dich, frei, läuft (F5).
- [x] Stehen alle wartenden Sessions schon als Chips in der Leiste, ist die Zahl am Umschalter nicht amber. Sonst nennt sie die wartenden Sessions, die kein Chip zeigt (F24).
- [x] „Beenden“ in der Kopfzeile wird unter der Maus rot wie das Symbol auf der Kachel (F25).
- [x] Der Rückweg heißt „Sessions“ statt „Raster“, wie die Seite, zu der er führt: Knopf über Vollbild, Listen und Vorschau, Tooltip und Menüeintrag, auf Deutsch und Englisch (Wunsch des Nutzers während der Umsetzung).

Listen und „Daneben“:

- [x] Beendet und Archiv zeigen die Zeit relativ wie die Kachel, absolut im Tooltip (F16).
- [x] Überschrift und Zeilen von Beendet und Archiv stehen an derselben Kante wie „Sessions“ im Raster (F17, F18).
- [x] Ein Eintrag im Archiv zeigt, dass ein Klick die Leseansicht öffnet (Pfeil und Tooltip) (F19).
- [x] „Daneben“: Der Hinweis passt zum Ablauf (erst eine Session, dann eine Seite), Titel stehen auf bis zu zwei Zeilen, eine hier schon offene Session sagt das sichtbar, und es gibt einen sichtbaren Knopf „Abbrechen“ (F20 bis F23).

Allgemein:

- [x] `DESIGN.md` beschreibt die geänderten Regeln (Atmen nur bei „braucht dich“, Punkt überall, kompakte Knöpfe mit 29 bis 30 px, F26).
- [x] `npm run check` und die E2E-Stufe `fake` laufen grün. Angepasste E2E-Erwartungen sind im Kommentar genannt, und `docs/screenshots/session-raster.png` ist neu erzeugt.
- [x] `impeccable detect` meldet für die geänderten Dateien keine Befunde.

## Comments

**2026-12-07, Klärung (Session in Worktree `session-grid-ux-e86b5b`):**

- Ziel: Feinschliff im bestehenden Look („Night Control Room“, `DESIGN.md`), kein Umbau. Dichte und Spaltenbreite des Rasters bleiben.
- Umfang: Session-Kacheln, Kopf des Rasters (Überschrift, Zähler/Filter, Knöpfe Features/Beendet/Archiv), Kopfzeile im Vollbild, Listen Beendet und Archiv sowie das Popup „Daneben“.
- Die Karte „Neue Session“ bleibt, wie sie ist: Ihr Stil ist gewollt.
- Grundlage: Kritik mit dem Skill `impeccable` gegen die laufende App (E2E-Build mit Demodaten, sieben Sessions in allen Zuständen). Bewertung 28/40, 27 Befunde (F1 bis F27). Der Detektor fand im Quelltext und im laufenden Fenster nichts. Die Nummern in den Kriterien verweisen auf diese Befunde.
- Entschieden mit dem Nutzer: alle vier Gruppen von Befunden. Lange Titel werden auf eine Zeile gekürzt, statt zwei Zeilen freizuhalten. Dazu kommen vier offene Punkte: Nur „braucht dich“ atmet, die Frage steht auf amber Live-Kacheln zweizeilig, der `/bg`-Hinweis steht einmal über dem Raster, und der Umschalter nimmt den Punkt statt „!“.
- Nicht in diesem Ticket, offen: Unter den meisten Kacheln bleibt eine leere Fußzeile (etwa 38 px unten, 14 px oben). „N braucht dich“ am Knopf Features zählt dieselben wartenden Sessions noch einmal.

**2026-12-07, Umsetzung (Commits `b574c3a` bis `2b31662`):**

- Alle Kriterien umgesetzt und geprüft: `npm run check` grün (1434 Tests, davon 2 neue für die Zähler). Die E2E-Stufe `fake` lief zweimal unter Windows grün, 133 Fälle, der zweite Lauf mit der Umbenennung und den Bildern. `impeccable detect` ergab für die zehn geänderten Komponenten keine Befunde. Gesehen in der App (E2E-Build mit Demodaten): Raster, gefiltertes Raster, Vollbild mit Kopfzeile und Umschalter, „Daneben“, Beendet und Archiv, bei 1440 × 900 und 1920 × 1080.
- Nur unter Windows geprüft, nicht unter macOS oder Linux.
- Nur aus dem Code und den E2E-Fällen, nicht mit eigenen Augen gesehen:
  - die Uhr für relative Zeiten (30 s), der gemeinsame Takt beim Atmen und die zweizeilige Frage auf einer amber Live-Kachel (die Demo-Frage war einzeilig);
  - das rote „Beenden“ unter der Maus und der Punkt vor dem Zustand der Subagents auf der Kachel;
  - die Zahl am Umschalter bei schmalem Fenster (800 px, 545 px).
- Kriterien beim Umsetzen genauer gefasst:
  - F2 sagt jetzt nur noch, dass die Statuszeilen gleich hoch beginnen. Die dunkle Fläche liegt eine Zeile tiefer, wenn eine Nachricht zweizeilig ist (Kacheln ohne Terminal, amber Live-Kacheln, Q2).
  - Subagents: Im Vollbild nennt die Kopfzeile nur ihre Zahl. Die Liste mit Punkt steht auf der Kachel und in der Zeile der Leseansicht.
- Weitere Entscheidungen beim Umsetzen:
  - Das Atmen dauert jetzt für „braucht dich“ 2,8 s wie in `DESIGN.md`, vorher 2 s.
  - Die Zahl am Umschalter hat drei Fassungen, je nachdem, wie viele Chips bei der Breite zu sehen sind. Wartende ohne Chip zeigt sie als „+1 braucht dich“.
  - Der Hinweis zu `/bg` steht unter der Linie der Zähler. Die Kachel sagt „Läuft in einem Terminal.“
  - Beendet und Archiv haben keine Höchstbreite mehr (vorher 1480 px), wie das Raster.
  - „Daneben“ hat unten immer die Leiste mit „Abbrechen“. Ohne gewählte Session sind „Links/Rechts öffnen“ gesperrt.
- E2E angepasst:
  - Die Zahl am Umschalter enthält „braucht dich“ nicht mehr, wenn die Session als Chip daneben steht; das `aria-label` nennt sie weiter.
  - Fertige Subagents sind `rgb(164, 175, 191)` statt grün.
  - Neu im Filterfall: „Alle zeigen“, Esc und der Fokus danach.
  - Der Rückweg heißt „Zurück zu den Sessions“ bzw. „Back to sessions“.
- Neu erzeugt: `docs/screenshots/session-raster.png`. Die übrigen README-Bilder sind unverändert.
