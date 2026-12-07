# 21: Session Grid, Session Cards UI/UX Improvements

**What to build:** use impeccable to improve everything sessions related

**Type:** task

**Status:** claimed

## Abnahmekriterien

Kacheln:

- [ ] Die letzte Nachricht steht auf jeder Kachel über der dunklen Fläche, mit und ohne Live-Terminal. In der Fläche stehen nur noch Hinweise zum Ort und der Verlauf (F1).
- [ ] Der Titel einer Kachel ist einzeilig und endet bei Überlänge mit „…“. Der volle Titel steht im Tooltip und im Namen für Screenreader. In einer Rasterzeile beginnen Statuszeile und Fläche aller Kacheln auf derselben Höhe (F2).
- [ ] Model und Zeit in der Statuszeile sind durch „·“ getrennt (F13).
- [ ] Subagents auf der Kachel und in der Kopfzeile sind als einzelne Einträge erkennbar: sichtbarer Abstand, Punkt vor dem Zustand. Ein fertiger Subagent ist gedämpft, nicht grün (F6, F7).
- [ ] Gesperrte Knöpfe „Umbenennen“ und „Beenden“ auf der Kachel erscheinen erst unter der Maus oder mit dem Fokus, wie „Verknüpfen“. Der Grund steht weiter im Tooltip (F11).
- [ ] Gesperrte Bedienelemente der Session-Ansichten haben 48 % Deckkraft wie `.button:disabled` (F12).
- [ ] Relative Zeitangaben („jetzt“, „vor 5 Min.“) gehen spätestens nach einer Minute weiter, auch ohne Änderung an der Session (F8).
- [ ] Nur Kacheln mit „braucht dich“ atmen. Laufende Kacheln behalten den blauen Rahmen ohne Atmen. Atmende Rahmen gehen im selben Takt, und der Takt in Code und `DESIGN.md` ist derselbe (Q1, F9, F10).
- [ ] Auf einer Live-Kachel mit „braucht dich“ steht die wartende Frage auf bis zu zwei Zeilen. Alle anderen Live-Kacheln behalten eine Zeile (Q2).
- [ ] Der Hinweis „Im Terminal /bg tippen …“ steht einmal über dem Raster, sobald eine Session im Terminal läuft, statt auf jeder dieser Kacheln. Die Kachel sagt weiter, dass die Session im Terminal läuft (Q4, offen aus `sessions/40`).

Kopf des Rasters:

- [ ] Ist ein Statusfilter aktiv, steht hinter den Zählern „Alle zeigen“. Esc im Raster hebt den Filter auf (F14).
- [ ] Die Zähler sind grammatisch richtig („1 braucht dich“, „2 brauchen dich“, „1 läuft“, „3 laufen“), auf Deutsch und Englisch (F15).
- [ ] Erscheint oder verschwindet die Scrollleiste, verschiebt sich das Raster nicht seitlich (F27).

Kopfzeile im Vollbild:

- [ ] Der Status steht überall als 7-px-Punkt mit Wort: Kachel, Kopfzeile, Umschalter (statt „!“) und „Daneben“ (F4, Q7).
- [ ] Der Umschalter ordnet wie das Raster: braucht dich, frei, läuft (F5).
- [ ] Stehen alle wartenden Sessions schon als Chips in der Leiste, ist die Zahl am Umschalter nicht amber. Sonst nennt sie die wartenden Sessions, die kein Chip zeigt (F24).
- [ ] „Beenden“ in der Kopfzeile wird unter der Maus rot wie das Symbol auf der Kachel (F25).

Listen und „Daneben“:

- [ ] Beendet und Archiv zeigen die Zeit relativ wie die Kachel, absolut im Tooltip (F16).
- [ ] Überschrift und Zeilen von Beendet und Archiv stehen an derselben Kante wie „Sessions“ im Raster (F17, F18).
- [ ] Ein Eintrag im Archiv zeigt, dass ein Klick die Leseansicht öffnet (Pfeil und Tooltip) (F19).
- [ ] „Daneben“: Der Hinweis passt zum Ablauf (erst eine Session, dann eine Seite), Titel stehen auf bis zu zwei Zeilen, eine hier schon offene Session sagt das sichtbar, und es gibt einen sichtbaren Knopf „Abbrechen“ (F20 bis F23).

Allgemein:

- [ ] `DESIGN.md` beschreibt die geänderten Regeln (Atmen nur bei „braucht dich“, Punkt überall, kompakte Knöpfe mit 29 bis 30 px, F26).
- [ ] `npm run check` und die E2E-Stufe `fake` laufen grün. Angepasste E2E-Erwartungen sind im Kommentar genannt, und `docs/screenshots/session-raster.png` ist neu erzeugt.
- [ ] `impeccable detect` meldet für die geänderten Dateien keine Befunde.

## Comments

**2026-12-07, Klärung (Session in Worktree `session-grid-ux-e86b5b`):**

- Ziel: Feinschliff im bestehenden Look („Night Control Room“, `DESIGN.md`), kein Umbau. Dichte und Spaltenbreite des Rasters bleiben.
- Umfang: Session-Kacheln, Kopf des Rasters (Überschrift, Zähler/Filter, Knöpfe Features/Beendet/Archiv), Kopfzeile im Vollbild, Listen Beendet und Archiv sowie das Popup „Daneben“.
- Die Karte „Neue Session“ bleibt, wie sie ist: Ihr Stil ist gewollt.
- Grundlage: Kritik mit dem Skill `impeccable` gegen die laufende App (E2E-Build mit Demodaten, sieben Sessions in allen Zuständen). Bewertung 28/40, 27 Befunde (F1 bis F27). Der Detektor fand im Quelltext und im laufenden Fenster nichts. Die Nummern in den Kriterien verweisen auf diese Befunde.
- Entschieden mit dem Nutzer: alle vier Gruppen von Befunden. Lange Titel werden auf eine Zeile gekürzt, statt zwei Zeilen freizuhalten. Dazu kommen vier offene Punkte: Nur „braucht dich“ atmet, die Frage steht auf amber Live-Kacheln zweizeilig, der `/bg`-Hinweis steht einmal über dem Raster, und der Umschalter nimmt den Punkt statt „!“.
- Nicht in diesem Ticket, offen: Unter den meisten Kacheln bleibt eine leere Fußzeile (etwa 38 px unten, 14 px oben). „N braucht dich“ am Knopf Features zählt dieselben wartenden Sessions noch einmal. Der Rückweg heißt „Raster“, die Seite aber „Sessions“.
