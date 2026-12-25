# Page Widgets: wie andere es lösen

**Stand:** 25. Dezember 2026. Grundlage für den [Plan](../../specs/page-widgets.md).

**Wie sicher ist das?** `[Q]`: Wortlaut an der Quelldatei gelesen. `[S]`: nur aus einem Suchauszug; vor einer Entscheidung an der Seite nachlesen. Die Seiten selbst waren aus der Arbeitsumgebung nicht erreichbar, bei `[Q]` wurde ihre Quelle auf GitHub gelesen.

## Kurz

- Vier frei belegbare Bereiche um jede Ansicht hat keines der geprüften Werkzeuge. Üblich sind feste Orte (VS Code, JetBrains) oder ein Raster auf einer eigenen Seite (Grafana, Kibana, Linear). Am nächsten kommt Home Assistant.
- Dichtes Auffüllen von Lücken und freies Ziehen bei wechselnden Größen vertragen sich schlecht.
- Gute Werkzeuge verschieben auch ohne Ziehen und setzen in Stufen zurück.
- Eigene Flächen nur für Widgets verschwanden mehrfach wieder.

## Werkzeuge

**VS Code**

- Feste Orte nehmen Ansichten auf, die Anordnung bleibt erhalten. „View: Move View“ und „View: Move Focused View“ wählen Element und Ziel aus einer Liste. Zurück geht es mit „Reset Location“ einzeln und „View: Reset View Locations“ für alles. [Q] [Custom Layout](https://code.visualstudio.com/docs/configure/custom-layout)
- Die Anordnung gehört zum Profil, das sich als Datei weitergeben lässt. [Q] [Profiles](https://code.visualstudio.com/docs/configure/profiles)
- Fehlt der Datenanbieter, steht dort nur ein Satz ohne Grund und Ausweg. [Q] [treeView.ts](https://github.com/microsoft/vscode/blob/main/src/vs/workbench/browser/parts/views/treeView.ts)

**JetBrains**

- Benannte Anordnungen; „Default“ ist nicht änderbar. [S] [Layouts](https://www.jetbrains.com/help/idea/tool-window-layouts.html)
- Verschieben über das Kontextmenü, Größe auch per Taste. [S] [Tool Windows](https://www.jetbrains.com/help/idea/manipulating-the-tool-windows.html)
- Die neue Oberfläche nahm Randelemente für mehr Ruhe zurück; Nutzer forderten die Namen wieder ein. [S] [JetBrains-Blog](https://blog.jetbrains.com/idea/2024/10/bridging-the-gap-between-the-classic-and-new-uis/)

**Home Assistant**

- Das frühere dichte Packen war unvorhersehbar: Ein Pixel Höhe konnte eine Karte in eine andere Spalte schieben. Fazit des Teams: Dichtes Packen, mehrere Bildschirmgrößen und leichtes Ziehen „cannot co-exist“. Heute gelten feste Schritte und Abschnitte. [Q] [Dashboard Chapter 1](https://www.home-assistant.io/blog/2024/03/04/dashboard-chapter-1/)
- Eine Ansicht kennt Kopf, Fuß und Seitenleiste neben den Abschnitten; ausschneiden und einfügen geht per Menü. [Q] [Sections](https://www.home-assistant.io/dashboards/sections/)
- Bei einer Spalte rückt die Seitenleiste unter den Inhalt oder wird zum Reiter. [Q] [hui-sections-view.ts](https://github.com/home-assistant/frontend/blob/dev/src/panels/lovelace/views/hui-sections-view.ts)
- Karten nennen Vorgabe- und Mindestgröße. [S] [Custom Card Sections](https://developers.home-assistant.io/blog/2024/11/06/custom-card-sections-support)

**Grafana**

- Neben dem freien Raster gibt es ein automatisches mit Mindestbreite. [S] [Dynamic Dashboards](https://grafana.com/whats-new/2026-04-08-dynamic-dashboards-is-now-generally-available/)
- Ziehen geht erst über 768 px Breite. [Q] [SceneGridLayoutRenderer.tsx](https://github.com/grafana/scenes/blob/main/packages/scenes/src/components/layout/grid/SceneGridLayoutRenderer.tsx)

**Kibana:** „Verschieben“ und „Größe“ sind mit Tab erreichbar, Pfeiltasten bewegen; zugeklappte Abschnitte laden nicht. [Q] [Arrange panels](https://www.elastic.co/docs/explore-analyze/dashboards/arrange-panels)

**Notion:** Module wandern per Menü, Zurücksetzen löscht keine Inhalte. [S] [Layouts](https://www.notion.com/help/layouts)

**Obsidian:** Benannte Anordnungen; beim Abgleich zwischen Geräten gingen welche verloren. [S] [Workspaces](https://obsidian.md/help/plugins/workspaces), [Forum](https://forum.obsidian.md/t/workspaces-obsidian-sync/105023)

**Linear:** Dashboards sind eigene Seiten; Widgets um eine Arbeitsansicht waren nicht zu finden. [S] [Dashboards](https://linear.app/changelog/2025-07-24-dashboards)

## Was zurückgenommen wurde

- **macOS Dashboard**, eine Fläche nur für Widgets, fiel mit Catalina weg; eine offizielle Begründung war nicht zu finden. [S] [MacRumors](https://www.macrumors.com/2019/06/13/goodbye-dashboard/)
- **Windows Gadgets:** Microsoft riet 2012 zum Abschalten, weil eine Lücke fremden Code mit den Rechten des Nutzers laufen ließ. [S] [Security Advisory 2719662](https://technet.microsoft.com/library/security/2719662)
- **Windows 11 Widgets** wurden 2026 leiser gestellt, weil sie ablenkten. [S] [Neowin](https://www.neowin.net/news/microsoft-admits-windows-11-widgets-are-distracting-and-overwhelming-announces-fixes/)
- **Jira:** Das Streichen von fünf Gadgets wurde nach Protest ausgesetzt. [S] [Atlassian Community](https://community.atlassian.com/forums/Jira-articles/We-re-pausing-the-removal-of-the-five-Jira-dashboard-gadgets/ba-p/3010205)

## Nutzung und Bedienung

- **Wer passt an?** Mackay, CHI 1991, 51 Nutzer über vier Monate: Viele passen nichts an, die größte Hürde ist fehlende Zeit. Alt und klein. [S] [PDF](https://www.lri.fr/~mackay/pdffiles/CHI91.Triggers.pdf)
- **WCAG 2.5.7:** Zum Ziehen gehört ein Weg mit einfachen Klicks. Ein Weg nur per Tastatur genügt dafür nicht. [Q] [Dragging Movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements)
- **Vorleser:** Je Element ein Knopf mit Menü und danach eine Ansage. [S] [Atlassian](https://atlassian.design/components/pragmatic-drag-and-drop/accessibility-guidelines/) Landmarken sparsam und eindeutig benannt. [S] [W3C](https://w3.org/WAI/ARIA/apg/practices/landmark-regions)
- **Warnfall:** Gridstack ließ sich laut GitLab nicht per Tastatur bedienen; ob das behoben ist, ist nicht geprüft. [S] [GitLab](https://gitlab.com/gitlab-org/gitlab-services/design.gitlab.com/-/issues/2885)
