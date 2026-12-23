# Recherche: ruhige Projektkarte (Spiele-Minimaps, Lineage-Graphen, Barrierefreiheit, Bibliotheken)

Stand 2026-12-20, Web-Recherche eines Subagenten (~25 Suchen). Spiele-UI-Quellen sind Blogs/Foren/Wikis: Praktikerkonsens, keine Studien. (k) = aus Vorwissen, nicht aus den Suchen.

## A. Spielkarten: was orientiert, was Gimmick ist

- **RTS-Minimap** (SC2, AoE, C&C): feste Ecke, festes Norden (Drehen desorientiert; gamedeveloper.com "where should we place the mini-map", "minimap rotation"); Sichtfenster-Rechteck mit Klick-zum-Springen; „zur letzten Meldung springen“ (SC2 Leertaste, wiederholt durch ältere) und gespeicherte Kamerapunkte (news.blizzard.com Steuerung). Nebel des Krieges in SC2 zeigt den zuletzt gesehenen Stand ausgegraut (Wikipedia Mini-map). Übertrag: „zuletzt bekannt, Stand hh:mm“ für alte Daten (Remote nicht geholt, CI nicht aktualisiert). Gimmick: blinkende Pings, Töne, Randblitze.
- **RPG-Weltkarte und Questlog**: eine verfolgte Quest mit sichtbarem nächstem Schritt, Questketten, entdeckt/unentdeckt. Kritik: Logs wachsen endlos, Wegmarken ersetzen Verständnis (PC Gamer zu Elden Ring), ein Marker sagt nicht, warum. Übertrag: Verfolgtes trägt Grund/nächsten Schritt als Wort; fertige Ketten klappen zu.
- **Techbaum (Civ VI)**: Hauptklagen unlesbare Symbole, unklare Linien, kaum sichtbarer Kontrast erforscht/unerforscht; ein beliebter Mod zeigt Voraussetzungen nur bei Fokus (CivFanatics, „Better Tech Tree“). Übertrag: Kanten nur für den Fokus, Status als Text.
- **Slay the Spire / FTL**: geschichteter DAG, eine Richtung, feste Knotenformen, sichtbare Wege; verfügbar/erledigt/gesperrt unterschieden, nicht nur durch Farbe. Nächste Analogie zu Idee→Release: geschichteter DAG mit Rängen = Stufen.
- **Hexbretter und Spielsteine**: Stein = laufender Agent auf einem Feld = Worktree ist lesbar; Hexgeometrie für nicht-räumliche Daten ist Gimmick.
- **Factorio/Satisfactory**: nützlich ist Fluss/Durchsatz zwischen Stufen (wo staut es sich); dekorative Bänder sind Gimmick.
- **Semantischer Zoom**: Furnas Degree-of-Interest; Heer & Card DOITrees; Gansner et al. (Vergröbern nach Abstand vom Fokus); Persistenzprinzip ZMLT (arXiv 1906.05996): was auf einer Zoomstufe sichtbar ist, verschwindet beim Hineinzoomen nicht.

## B. Lineage- und Abhängigkeitsansichten in Entwicklerwerkzeugen

- dbt: n-Hop-Auswahl `2+model+3` (Ego-Graph, auch als Text/Tastatur).
- Nx: `--focus`, `--affected`, Nähe-Regler, zusammengesetzte Knoten je Ordner, aufklappbar.
- Dagster: Asset-Graph wurde im Großen „fast unbenutzbar“; Lösung Baum in der Seitenleiste, einklappbare Gruppen (dagster.io/blog/scaling-dag-visualization). Ein Baum neben dem Graphen ist Nutzen, nicht nur Barrierefreiheit.
- Backstage: Höchsttiefe, Tiefe 1 auf Karten. Datadog, OVH: Tiefe auf/ab, Vorgabe etwa 2.
- Linear: kein Graph auf Ticketebene; Abhängigkeiten als Linien auf einer Zeitachse plus Felder „Blocked by/Blocking“.
- Trace-Wasserfälle (Jaeger, Datadog, Grafana): Zeilen auf Zeitachse, eingerückter Baum, „Fokus auf Span“, Zeitbereichs-Minimap. Passt für Session-Bäume (Fork/Fortsetzen).
- GitHub-Netzwerkgraph / `git log --graph` (k): Zeitachse und Spur je Branch; lesbar für Dutzende, nicht mehr.
- Obsidian-Graph: Paradebeispiel „Hairball“; Nutzer behalten nur den lokalen Graphen.
- Miro/tldraw: manuelles Platzieren skaliert nicht für abgeleitete Daten; tldraw-SDK nicht MIT (k).

Layouts, die skalieren: geschichteter Sugiyama-DAG mit Stufenspalten; Bahnen je Bereich/Epic; Zeitachse für Sessions, Branches, CI; Ego-Graph 1/2/∞; Aggregation über zusammengesetzte Knoten; Fokus+Kontext. Kraftlayout höchstens lokal.

## C. Barrierefreiheit

- Textform zuerst: APG Tree View oder Treegrid (Spalten Status, Branch, CI); Querverweise als Text oder Linkliste. GitHub: roving tabindex verlässlicher als `aria-activedescendant` (VoiceOver).
- Data Navigator (CMU): Tastatur- und Screenreader-Navigation über beliebige Graphen; Beziehungen in Worten ansagen („Session 3, abgezweigt aus Session 1, 2 Kinder, Branch feat/x, CI rot“). Olli: Baum von Beschreibungen in Stufen. Chartability: 50 Heuristiken.
- Vue Flow ab 1.8: `nodesFocusable`, `ariaLabel`; Tab durch 1000+ Knoten ist unbrauchbar, also ein Tabstopp, Pfeile entlang der Kanten.
- Sonifikation (Highcharts) deckt keine Knoten-Kanten-Graphen ab: weglassen.
- Reduzierte Bewegung (WCAG 2.3.3): springen statt schwenken, keine Layoutanimation.

## D. Bibliotheken (Vue 3 + TS, Electron)

| Bibliothek | Lizenz | Notiz |
|---|---|---|
| elkjs | EPL-2.0 (schwaches Copyleft, Verträglichkeit mit MIT-Verteilung prüfen) | bestes Schichtenlayout, verschachtelte Knoten, Worker; groß (~1,4 MB min) |
| @dagrejs/dagre | MIT (k) | klein, schnell, deterministisch, wenig Optionen, schwach bei Verschachtelung |
| d3-dag | MIT (k) | Sugiyama, Zherebko, Grid (Spur je Branch); optimales Entkreuzen langsam (k) |
| Vue Flow | MIT | DOM/SVG-Knoten als Vue-Komponenten, a11y-Props, MiniMap (nur aria-label) |
| Cytoscape.js | MIT | Canvas/WebGL, viele Algorithmen; ohne DOM-a11y, Textbaum nötig |
| Sigma.js + graphology | MIT | WebGL, Zehntausende Knoten, nur Kraftlayouts, Overkill |
| eigenes SVG/Canvas + Layout | – | volle Kontrolle über ruhigen Stil und a11y |

## 10 Empfehlungen

1. Geschichteter DAG mit Stufenspalten (Idee | Ticket | Session | Branch/Worktree | PR/CI | Release), feste Richtung, kein Kraftlayout.
2. Bahnen je Bereich/Epic; optional Zeitachse für Session-Bäume und CI.
3. Standardmäßig aggregiert (zusammengesetzte Knoten), aufklappbar; Ego-Graph des Fokus 1/2/∞.
4. Kanten nur für den Fokus deutlich, sonst leise oder verborgen.
5. Status als Wort an jedem Knoten; Form/Symbol zweiter, Farbe dritter Kanal.
6. Nebel als Alter der Daten („Stand 14:02“), nie Live vortäuschen.
7. Warteschlange statt Alarm: „Nächstes, das mich braucht“ als Befehl, leise Zahl.
8. Sichtfenster im Übersichtsbild mit Klick- und Tastensprung; gemerkte Ansichten.
9. Textansicht gleichrangig (Treegrid, roving tabindex), geteilte Auswahl.
10. Stabiles Layout (sortierte Eingabe, Positionen bleiben), reduzierte Bewegung respektiert.

## 5 Anti-Muster

1. Globaler Kraftgraph („Hairball“).
2. RTS-Alarmästhetik: Blinken, pulsierende Plaketten, Ton, Kamera springt von selbst.
3. Zustand nur als Farbe.
4. Questlog, das nie vergisst: Erledigtes bleibt ewig; stattdessen zu einem Sammelknoten falten.
5. Deko-Spielrahmen (Hexfelder, Pergament, Sprites) und erklärende Tooltips als Ersatz für klare Kodierung.
