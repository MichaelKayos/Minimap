# 08: Whiteboards in der Seitenleiste

**What to build:** Den Bereich Whiteboards mit den Bausteinen des App-Rahmens gestalten. Boards lassen sich direkt über die Seitenleiste finden und öffnen.

**Type:** task

**Blocked by:** 04, 05

**Status:** ready-for-agent

Plan: [whiteboards/spec.md](../spec.md), Entscheidungen 2, 11, 13.

## Abnahmekriterien

- [ ] Kopfzeile, Listenzeilen, Symbole, Einzüge, Auswahl und Fokus verwenden die vorhandenen Komponenten und Design-Tokens des App-Rahmens. Der Bereichsname führt zur Übersicht.
- [ ] Projekt und Persönlich, alle Boards, Vorlagen und Archiv sind erreichbar. Angeheftete Boards folgen der gewählten Ansicht. Die Suche findet Boards und Gruppen auch in geschlossenen Zweigen.
- [ ] Pfeile klappen Gruppen auf und zu. Der Gruppenname öffnet die Kacheln, der Boardname den Editor. Nur ein Eintrag ist als aktuell markiert.
- [ ] Zwischen null, einem und mehreren angehefteten Boards ändern sich weder die Position der Gruppennamen noch die Scrollposition des Baums. Weitere Pins bleiben über den eigenen Scrollbereich erreichbar.
- [ ] Die Leiste lässt sich mit Maus und Tastatur in der Breite ändern und zurücksetzen. Schmale Fenster nutzen die Schublade. Der Gruppenbaum scrollt getrennt von Kopfzeile und Einstellungen.
- [ ] „Alle Whiteboards“ führt auch aus dem Editor in die Bibliothek. Die Seitenleiste lässt sich mit dem Kopfleistensymbol wieder öffnen.

## Comments

[Clickdummy](../prototype/bibliothek/clickdummy.html#sidebar) · [Kopfzeile](../../../src/renderer/src/components/frame/SidebarHeading.vue) · [Liste](../../../src/renderer/src/components/frame/SidebarPlaceList.vue) · [Breiten](../../../src/renderer/src/frame/sidebar-width.ts)

15.12.2026 · Übergabe an den Autopilot. Seitenleiste, Tastatur und Scrollposition.
