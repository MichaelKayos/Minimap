---
references:
  - .scratch/app-rahmen/prototype/fensterrahmen/index.html
  - .scratch/app-rahmen/specs/fensterrahmen.md
---

# 31: Seitenleiste unter der Titelzeile wie im Klick-Dummy

**What to build:** Die Seitenleiste bekommt die ruhigere Form aus dem Klick-Dummy: Sie geht nahtlos in die Titelzeile über, die Reiter sind ein Schalter über die volle Breite, und Suche und Ordnerwechsel, die jetzt in der Titelzeile stehen, verschwinden aus ihr. Der Session-Baum bleibt, wie er ist.

**Type:** task

**Blocked by:** 28, 29

**Status:** ready-for-agent

## Was gebaut wird

- **Nahtlos nach oben:** Seitenleiste und linker Teil der Titelzeile sind eine Fläche (`--sidebar`), ohne Linie dazwischen. Zum Arbeitsbereich trennt der Tonwechsel (`--sidebar` zu `--base`); die Linie rechts der Seitenleiste entfällt, der Ziehgriff zum Verbreitern (`SidebarResizer`) bleibt und zeigt sich beim Überfahren.
- **Reiter:** Explorer und Sessions als ein Schalter über die volle Breite der Seitenleiste, wie im Dummy (eingelassene Fläche `--inset`, gewählter Reiter `--hover` und fett). Reihenfolge, Kürzel und Tastaturbedienung der Reiter bleiben wie heute (sessions/42). Der Knopf „Alle einklappen“ bleibt in derselben Zeile.
- **Was in die Titelzeile gewandert ist, fällt weg:** das Suchfeld „Datei suchen“ im Explorer (jetzt in der Titelzeile, 28), die Zeile mit dem Ordnernamen und „Ordner wechseln“ im Fuß (jetzt der Umschalter, 29).
- **Einklappen auch im breiten Fenster:** Der Knopf der Seitenleiste in der Titelzeile ist in jeder Breite da (heute nur bis 760 px). Im breiten Fenster klappt er die Seitenleiste ein und aus, wie im Dummy: Der Arbeitsbereich nimmt die volle Breite, der linke Teil der Titelzeile schrumpft auf seine Knöpfe, der Umschalter des Ordners rückt nach. Im schmalen Fenster öffnet er wie bisher die Schublade. Der Zustand bleibt gemerkt wie die Breite der Seitenleiste. Dazu ein Eintrag „Seitenleiste“ mit Häkchen unter „Ansicht“. Beim Einklappen geht der Fokus aus der Seitenleiste auf den Knopf.
- **Session-Baum bleibt:** `SessionTree.vue` mit seinen Gruppen, Subagents, Tickets, Kontextmenüs und Zeilen bleibt in Aufbau und Verhalten unverändert. Angeglichen wird nur, was ohnehin geteilt ist: Zeilenhöhe und Innenabstand der Zeilen beider Bäume (`:where(.side-panel) .row` in `App.vue`), passend zum Dummy (30 px, Abstand 8 px).

## Nicht in diesem Ticket

- Die flache Liste „Alle Sessions / Features / Aktiv / Beendet“ aus dem Dummy. Sie war nur Platzhalter; der Session-Baum bleibt.

## Abnahmekriterien

- [ ] Seitenleiste und Titelzeile darüber sind eine Fläche ohne Linie; zum Arbeitsbereich trennt der Tonwechsel; Verbreitern geht weiter (Screenshot neben dem Dummy).
- [ ] Die Reiter sind ein Schalter über die volle Breite; Kürzel, Pfeiltasten und `aria-selected` wie bisher (bestehende Tests grün).
- [ ] Kein Suchfeld und keine Ordnerzeile mehr in der Seitenleiste; Datei suchen und Ordnerwechsel gehen über die Titelzeile und die Kürzel.
- [ ] Session-Baum unverändert in Inhalt und Verhalten (bestehende Tests von `SessionTree` grün, unverändert).
- [ ] Im breiten Fenster klappt der Knopf (und „Ansicht → Seitenleiste“) die Seitenleiste ein und aus; der Arbeitsbereich nutzt die volle Breite, die Titelzeile rückt nach; `aria-expanded` stimmt; der Zustand übersteht einen Neustart (Unit- und Komponententest).
- [ ] Schmales Fenster: Die Seitenleiste als Schublade hat dieselbe Form.
- [ ] `npm run check` grün.

## Comments
