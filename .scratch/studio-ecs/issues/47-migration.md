# 47: Umstellung eingebauter Funktionen planen und prüfen

**What to build:** Eine nachvollziehbare Liste ordnet jedem Produktbereich seine eingebauten Funktionen, Quellen, Besitzer und offenen Migrationsschritte zu.

**Type:** task

**Plan:** [Entscheidungen D6, D8, D10](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md) · [App, Kern und Plugins](../../architecture/specs/plugin-app-core.md)

**Blocked by:** 12, 15, 16, 42

**Status:** ready-for-agent

## Umsetzungsschnitt

Als Inventar die registrierten Produkteinstiege und ECS-Definitionen je Produktbereich auswerten. Zuordnung, Quelle und Umstellungsstand als überprüfbaren Bericht erzeugen. Methoden und rein interne Hilfsfunktionen sind keine eigenen Produkteinstiege. Die Bestandsaufnahme begründet sichtbare Lücken. Vor dem Anlegen eines Folgetickets nach einer bereits offenen Migration derselben Funktion suchen. Keine automatische Übergabe der Folgetickets. Keine neue ECS-Laufzeit und keine Migration laufender Sessions in dieser Aufgabe.

Den geprüften Zuschnitt aus prozesse-und-zusammenbau/15 und testarchitektur/94 beim Inventarvergleich verwenden. Neue Funktionen dürfen weder App-Interna noch nicht deklarierte Ports voraussetzen.

## Abnahmekriterien

- [ ] Jede Funktion ist als ausführbare Definition, technischer Baustein oder offene Migration benannt. Für jede offene Migration existiert ein verlinktes Folgeticket mit Paritätsfällen. Ein Folgeticket kann mehrere benannte Funktionen desselben Bereichs abdecken.
  - Prüfung: standard · Jede offene Migration verweist auf ein gültiges Ticket · manual
- [ ] Pro Bereich gilt genau ein führender Schreibweg. Alte und neue Ansicht werden gegen dieselben Belege geprüft. Ein Rückweg bei fehlgeschlagener Umstellung ist beschrieben.
  - Prüfung: standard · Das abgeschaltete Paket hinterlässt keinen zweiten Schreibweg · manual
- [ ] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Inventarvergleich mit Markierungen, Workflow, Projektkarte, Agenten und einem deaktivierten Paket · manual

## Comments

21.12.2026 · Übergabe an den Autopilot. Inventar und verlinkte Lücken kontrollierbar.
