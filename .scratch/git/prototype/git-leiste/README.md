# Git-Leiste ausprobieren

[Clickdummy öffnen](clickdummy.html). Eine Datei, läuft im Desktop-Browser. Am besten über einen lokalen Server öffnen (`python3 -m http.server` im Repo, dann `http://127.0.0.1:8000/.scratch/git/prototype/git-leiste/clickdummy.html`); als `file://` geht es auch.

Grundlage ist Ticket [06](../../issues/06-git-leiste-mit-verlauf.md). Farben, Knöpfe, Statusleiste, Seitenleiste, Kacheln, Kontextmenü und Feldkopf sind aus der App kopiert (`styles/tokens.css`, `styles/buttons.css`, `EnvironmentStatusBar.vue`, `SidePanel.vue`, `SidebarViews.vue`, `SessionTile.vue`, `SessionHeader.vue`, `ContextMenu.vue`), zum Teil über den Clickdummy der Worktrees. Neu sind die Leiste rechts, der Graph, die Details eines Commits und der Diff im Feld.

**Echt:** Commits, Merges, Autor, Zeit, Nachrichten, Dateien mit +/− und die Diffs der obersten acht Commits stammen aus diesem Repo (`main` am 13.12.2026, 60 Commits der ersten Eltern; der Feature-Branch `codex/reliability-performance-quality` in dem Stand, bevor er als #43 zusammengeführt wurde). Je Merge sind höchstens 30 zusammengeführte Commits geladen, die Zahl am Knopf ist die echte.
**Erfunden:** die drei Änderungen im Arbeitsordner und ihre Diffs, der Konflikt, der Upstream des Feature-Branches (zwei Commits zurück), die Sessions. Nichts wird gespeichert.

## Zum Durchklicken

1. **Öffnen und schließen:** Branch und Zustand in der Statusleiste sind ein Knopf. Er öffnet die Leiste rechts und schließt sie wieder, ebenso ✕ in der Leiste und ⌘⇧G bzw. Strg+Umschalt+G. Am linken Rand lässt sich die Breite ziehen (240–560 px, auch mit ←/→ am Rand). Offen/zu und Breite bleiben über einen Neustart erhalten.
2. **Kopf:** Branch, voraus/zurück wie in der Statusleiste, darunter der Upstream und „gleichauf“, wenn nichts fehlt.
3. **Änderungen:** Dateien im Arbeitsordner mit Buchstabe (M, A, D, U), Name, Ordner und +/−. Ein Klick öffnet den Diff im Feld. Mit „Merge mit Konflikt“ steht „Merge läuft“ darüber und die Datei mit Konflikt trägt ein rotes U.
4. **Verlauf (Standard: aufgeklappt, Runde 2):** die Linie des aktuellen Branches mit allen Merges aufgeklappt; ihre Commits stehen als Seitenlinie darunter, mit „+n weitere“, wenn mehr als 30 kommen. Eine Seitenlinie zeigt nur erste Eltern; führt sie nicht auf die nächste Zeile der Branch-Linie, endet sie mit einem kurzen offenen Strich. Die Breite des Graphen gilt je Merge-Block. Oben rechts am Verlauf schaltet der kleine Knopf „Nur Branch-Linie“ (gedrückt hinterlegt) auf die reduzierte Ansicht; die Wahl bleibt erhalten. In beiden Ansichten klappt „+n“ rechts an einem Merge diesen einzeln auf und zu. Pull-Request-Merges zeigen Nummer und Branch statt „Merge pull request … from …“. **Farben (Runde 3):** Jede Seitenlinie hat einen eigenen Stufenton (violett, türkis, orchidee, stein, dann von vorn); die PR-Nummer an der Merge-Zeile trägt dieselbe Farbe. Die Linie des aktuellen Branches bleibt grau, unter der Basis ist alles gedämpft.
5. **Details:** Ein Klick auf eine Zeile öffnet darunter Betreff, Nachricht (sechs Zeilen, dann „Ganze Nachricht“), Autor, Zeit, Hash (Klick kopiert) und die Dateien. Eine Datei öffnet ihren Diff im Feld; ✕ oder Esc schließt ihn.
6. **Feature-Branch** (Prototyp-Leiste oder `#branch`): ↑2 im Kopf, der Upstream als Marke zwei Commits tiefer, nach 59 Commits die Linie „Basis main“; was darunter liegt, ist gedämpft.
7. **Kontextmenü:** Rechtsklick auf eine Zeile (oder Umschalt+F10): „Hash kopieren“, „Betreff kopieren“, am Merge auch Auf- und Zuklappen.
8. **Tastatur im Verlauf:** ↑/↓ wandern, Enter öffnet die Details, → klappt einen Merge auf, ← zu.
9. **Prototyp-Leiste:** Branch, Arbeitsordner (Änderungen, sauber, Konflikt), „Reduziert“, „HEAD losgelöst“, „Kein Git“, Sprungknöpfe und ein Protokoll der Git-Befehle, die der Hauptprozess lesen würde.

## Direkt in einen Zustand

- `#start`: Leiste offen, `main`, drei Änderungen, Merges aufgeklappt
- `#reduced`: reduzierte Ansicht (nur Branch-Linie)
- `#closed`: Leiste zu
- `#commit=2c52606`: Details eines Commits (ohne Wert: der zweite Commit)
- `#reduced&expand=2c52606`: reduziert, ein Merge einzeln aufgeklappt
- `#diff=2c52606:5`: Diff der sechsten Datei von `2c52606`
- `#working`: Diff der ersten geänderten Datei im Arbeitsordner
- `#branch`: Feature-Branch; `#branch&base`: bis zur Basis gescrollt
- `#clean`, `#conflict`: Arbeitsordner sauber bzw. Merge mit Konflikt
- `#detached`, `#nogit`: HEAD losgelöst, kein Git
- `#collapsed`: „Änderungen“ zugeklappt; `#wide`: Leiste 440 px breit
- `&panel`: öffnet die Prototyp-Leiste

Teile lassen sich verbinden, etwa `#branch&commit&panel`.

## Offen für die nächste Runde

- Branch-Farben nutzen die Stufentöne, die sonst die Spalten des Boards färben. Passt die Doppelnutzung, oder braucht der Graph eigene Töne?
- Diff-Farben: hinzugefügt auf `accent-bg`, entfernt auf `red-bg`, nicht Grün, weil Grün „bereit“ meint. Passt das?
- Aufgeklappt sind es auf `main` 342 Zeilen statt 40; der Graph bleibt meist bei zwei Spuren, an wenigen Merges vier.
- Ziehen eines Commits oder einer Datei in den Chat einer Session ist nicht gebaut.
- PRODUCT.md und ADR 0016/0017 sagen „keine Git-Oberfläche“; die Leiste liest nur, ändert aber diesen Satz.
