# Der App-Rahmen ist eine Hülle, Bereiche melden Ansichten an

25. Dezember 2026 · Angenommen mit dem Urteil zu G5. Plan: [App-Rahmen als reine Hülle](../../.scratch/oberflaechen-architektur/specs/app-rahmen-als-huelle.md), dort die Entscheidungen 1, 2, 17 bis 19, 26, 36, 40, 58, 66, 83, 88, 90, 93 und 95 bis 128. Ergänzt [ADR 0021](0021-eine-plugin-api-fuer-kern-und-nutzer.md) und lässt [ADR 0049](0049-tabs-im-hauptbereich.md) unverändert.

**Ausgangslage.** Der Rahmen (Titelzeile, Leisten, Felder, Tabs, Statusleiste) importiert die Fachbereiche direkt, am 25. Dezember 2026 an 356 Stellen. Eine neue Ansicht in Feld und rechter Leiste ändert neun Dateien des Rahmens und eine der Host-API. Kern-Erweiterungen wie Git und die Inbox melden sich an, Sessions, Terminal, Board, Explorer und Einstellungen nicht. Der Versuch mit dem Terminal, dem schwersten Fall, ist bestanden: Es zieht zwischen Kachel, Feld und rechter Leiste um, ohne neu aufzubauen und ohne einen Behälter eigens dafür. Belegt ist das Umhängen; Auswahl, Titel, Status und Startanzeige lagen im Versuch noch im Rahmen und werden erst im ersten Inkrement erprobt.

**Entscheidung.**

- **Der Rahmen importiert keinen Bereich.** Er kennt Regionen, Ansichtsregister und Navigation. Kernbereiche werden feste Kern-Erweiterungen wie Git. „Fest“ heißt nicht abschaltbar, nicht „außerhalb der API“ (schärft Q11 im Plan Erweiterungen).
- **Regionen sind eine geschlossene Menge:** Ribbon, linke Leiste, Hauptbereich, rechte Leiste, Statusleiste, Titelzeile, Überlagerungen, Stapel des Fensters. Das Raster ist eine Ansicht der Sessions, keine Region.
- **Eine Ansicht hat eine Typ-ID `<erweiterung>.<name>` und steht im Register.** Eine Region zeigt sie nur über ID und Angaben. Das Register löst `pages`, `pageAside`, `paneKinds`, `sidebarLists` und `rightBars` ab.
- **Ansicht und Rahmen sprechen nur über einen Vertrag:** Fokus, Esc, Verlauf, Titel, Statuswort, Ansage, Rückfrage. Was die Hülle steuert, erreicht eine Ansicht nur über eine schmale API, nie über Stores des Rahmens. Umgebung, Einstellungen, Dialoge und Hinweise bleiben gemeinsame Dienste, die ein Bereich direkt nutzt.
- **Die Rückfrage beantwortet der Bereich,** nicht die gezeigte Komponente: So zählt auch ein Entwurf in einem Tab, den gerade niemand zeichnet. Still sichern darf er sofort; was der Nutzer wählt, wirkt erst, wenn alle Antworten feststehen.
- **Ob ein gemerkter Inhalt noch gilt, sagt der Bereich:** Er kennt archivierte Sessions, beendete Shells und gelöschte Dateien, der Rahmen nicht mehr.
- **Ersetzt wird je Ansicht, nie eine ganze Region,** und nur, wenn die Ansicht sich ersetzbar erklärt.
- **Was nur ein Bereich liest, wird eine Fähigkeit** dieses Bereichs und verlässt die Host-API.
- **Die Verträge `stored-layout` und `stored-tabs` und die gemerkten Bereiche in den Einstellungen werden offen,** aber nur für Arten, die der Hauptprozess nicht kennt; die heutigen prüft er weiter streng. Er speichert weiter nur. Was niemand mehr anmeldet, bleibt erhalten und steht als „nicht verfügbar“ da. Fällt eine Ansicht aus, endet dadurch nie ein Prozess.
- **Die Invarianten der Sessions gehören den Sessions,** nicht dem Rahmen. Der Rahmen setzt nur „ein Zuhause je Inhalt“ durch.
- **Jede Stufe meldet zuerst an und zieht dann um:** Die Kern-Erweiterungen entstehen als Hülle, melden die Ansichten je Region an, und erst danach ziehen Stores, Composables und Dialoge um.

**Verhältnis zu ADR 0021.** Kern und Nutzer nutzen weiter dieselbe API; Ansichten, Ersetzen und Beiträge je Region lassen sich als Daten in einem Manifest ausdrücken. Bis zu einem eigenen Plan lehnt die App ein Manifest, das sie nennt, mit Grund ab. Vier Teile sind benannte Ausnahmen und nur für Kern-Erweiterungen:

| Ausnahme | Umfang |
| --- | --- |
| Behälter der Titelzeile | nur Remote Control, Schalter des Whiteboards, Aufmerksamkeit |
| Behälter für den Stapel des Fensters | nur die Freigabe-Anfragen und der leise Vorschlag eines Agenten |
| Liste `windowParts` für Teile ohne offene Umgebung | heute Whiteboard und Konten |
| Fähigkeiten, die dieser Umbau anlegt | anbieten darf nur der Kern; die fünf schon offenen bleiben offen |

**Rücknahme.** Punkt 5 der Entscheidung vom 18. Dezember 2026 ([Plan Erweiterungen](../../.scratch/erweiterungen/spec.md), „Keine Behälter `titleBarItems`“) gilt nicht mehr für Kern-Erweiterungen und das, was heute in der Titelzeile steht. Neue Knöpfe bleiben dort ausgeschlossen, für Nutzer-Erweiterungen gilt der Punkt weiter. Die Knöpfe „Interview“ kommen nicht zurück.

**Verhältnis zu ADR 0049.** ADR 0049 gewinnt. „Verdeckt montiert bleiben“ ist ein Wunsch der Ansicht: Gezeichnet werden höchstens der vordere Tab und der zuletzt gezeigte Workspace-Tab. Jeder Inhalt hat ein Zuhause, ein Wechsel des Tabs fragt nie, erst Schließen fragt.

**Warum.** Ein neuer Bereich soll den Rahmen nicht ändern, und viele Änderungen sollen nebeneinander entstehen, ohne sich in denselben Dateien zu treffen (Treiber 2 und 3 der [Zielarchitektur](../architecture.md#zielarchitektur)).

**Verworfen.**

- **Nur die bestehenden Behälter nutzen:** Sie können dieselbe Ansicht nicht in zwei Regionen zeigen, keine Lebensdauer erklären und nicht ersetzen.
- **Ganze Regionen übernehmen lassen:** Eine Erweiterung könnte Fokus, Esc und Verlauf der ganzen App brechen.
- **Titel und Status als Ereignis der Komponente:** Ein Inhalt, den niemand zeichnet, meldet nichts; Liste und Ansage brauchen ihn aber.
- **Nichts ändern:** Eine neue Ansicht in Feld oder rechter Leiste ändert dann weiter neun Dateien des Rahmens. Ein neuer Einhängepunkt ändert die Host-API auch nach dem Umbau; das spricht für keinen der Wege.

**Folgen.**

- `definePlugin` und `defineRendererPlugin` ändern sich; jede Änderung steht in `docs/breaking-changes.md`.
- Wer etwas in Titelzeile, Stapel oder `windowParts` stellen will, braucht eine neue Entscheidung.
- Bis Stufe 7 bestehen alter und neuer Weg nebeneinander. Die Ausgangslisten unter `scripts/quality/app-frame/` zeigen den Rest und werden nur kürzer.
- Das erste Inkrement sind Register, Vertrag, Felder und rechte Leiste. Danach entscheidet der Nutzer an festen Schwellen, ob der Umbau weitergeht. Beim Parken geht das Gebaute nach `main`; die Bereiche bleiben, wo sie sind.
- Bis zu seinem Umzug baut nur der heutige Weg Terminals auf; Felder und rechte Leiste melden ihm den Platz.
- Zurück auf eine ältere App geht ohne Verlust für heutige Inhalte, weil die App deren heutige Namen weiter schreibt. Ein Tab mit einer neuen Art von Inhalt kann dort wegfallen. Dateien und Sessions sind nie betroffen.
