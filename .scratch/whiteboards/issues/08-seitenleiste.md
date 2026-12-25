---
stage: verify
---

# 08: Whiteboards in der Seitenleiste

**What to build:** Den Bereich Whiteboards mit den Bausteinen des App-Rahmens gestalten. Boards lassen sich direkt über die Seitenleiste finden und öffnen.

**Type:** task

**Blocked by:** 04, 05

**Status:** ready-for-agent

Plan: [whiteboards/spec.md](../spec.md), Entscheidungen 2, 11, 13.

## Abnahmekriterien

- [x] Kopfzeile, Listenzeilen, Symbole, Einzüge, Auswahl und Fokus verwenden die vorhandenen Komponenten und Design-Tokens des App-Rahmens. Der Bereichsname führt zur Übersicht.
  - Beleg: test · `unit/renderer/src/components/frame/SidePanel.heading.test.ts` › „ein Klick zeigt die Seite“ · 82c2cbaa8
- [x] Projekt und Persönlich, alle Boards und Vorlagen sind erreichbar. Angeheftete Boards folgen der gewählten Ansicht. Die Suche findet Boards und Gruppen auch in geschlossenen Zweigen.
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardsSidebar.test.ts` › „findet Boards und Gruppen auch in zugeklappten Zweigen“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardTemplates.test.ts` › „wieder die Boards“ · 82c2cbaa8
- [x] Pfeile klappen Gruppen auf und zu. Der Gruppenname öffnet die Kacheln, der Boardname den Editor. Nur ein Eintrag ist als aktuell markiert.
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardGroups.test.ts` › „nur der Pfeil klappt einen Zweig“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardsSidebar.test.ts` › „der Boardname öffnet den Editor und wählt die Gruppe“ · 82c2cbaa8
- [x] Zwischen null, einem und mehreren angehefteten Boards ändern sich weder die Position der Gruppennamen noch die Scrollposition des Baums. Weitere Pins bleiben über den eigenen Scrollbereich erreichbar.
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardsSidebar.test.ts` › „hat leer und voll denselben Rahmen mit eigenem Rollen“ · 82c2cbaa8
- [x] Die Leiste lässt sich mit Maus und Tastatur in der Breite ändern und zurücksetzen. Schmale Fenster nutzen die Schublade. Der Gruppenbaum scrollt getrennt von Kopfzeile und Einstellungen.
  - Beleg: test · `unit/renderer/src/components/frame/SidebarResizer.test.ts` › „ändert die Breite über Pfeiltasten und setzt sie mit Enter zurück“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/frame/EnvironmentView.narrow.test.ts` › „ein Bereich öffnet die Schublade mit seinem Inhalt“ · 82c2cbaa8
- [x] „Alle Whiteboards“ führt auch aus dem Editor in die Bibliothek. Die Seitenleiste lässt sich mit dem Kopfleistensymbol wieder öffnen.
  - Beleg: test · `unit/renderer/src/components/whiteboards/WhiteboardsPanel.test.ts` › „erst nach der Rückfrage zur Übersicht“ · 82c2cbaa8
  - Beleg: test · `unit/renderer/src/components/frame/EnvironmentView.keys.test.ts` › „der Knopf klappt im breiten Fenster ein“ · 82c2cbaa8

## Comments

[Clickdummy](../prototype/bibliothek/clickdummy.html#sidebar) · [Kopfzeile](../../../src/renderer/src/components/frame/SidebarHeading.vue) · [Liste](../../../src/renderer/src/components/frame/SidebarPlaceList.vue) · [Breiten](../../../src/renderer/src/frame/sidebar-width.ts)

15.12.2026 · Übergabe an den Autopilot. Seitenleiste, Tastatur und Scrollposition.

18.12.2026 · Gebaut in Welle 6 des Umsetzungslaufs (`feature/whiteboards`), Commits e20017e8f,e44cb8599,295665bc1. Prüfung am Ende.

24.12.2026 · Das Archiv in der Seitenleiste ist nach [10](10-kachelaktionen.md) verschoben (Entscheidung des Nutzers): Archivieren lässt sich ein Board erst dort.

25.12.2026 · Ins Nachprüfen, Stand `82c2cbaa8`: CI „Entwurf grün“ (betroffene Unit-Tests und E2E auf Linux); lokal Whiteboard- und Canvas-Tests 1147 bestanden, `npm run check:push`, `npm run quality:change`, Typprüfung und Build grün. Nicht live geprüft: Englisch, macOS. Grenzen: „Zurück“ führt aus einem offenen Board nicht in die Übersicht. Verhalten der Seitenleiste mit vielen angehefteten Boards ist nicht gemessen. Von Hand prüfen: Viele Boards anheften und die Leiste schmal ziehen.
