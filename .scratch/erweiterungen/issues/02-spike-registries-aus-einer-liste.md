# 02: Spike: Registries aus einer Liste von Kern-Erweiterungen, mit der Inbox

**What to build:** Prüft auf einem Branch, ob Vertrag, Routen, Seiten, Befehle, Einstellungen und Texte aus einer statischen Liste von Kern-Erweiterungen abgeleitet werden können, ohne eine Prüfung zu verlieren (Research EXP-04, EXP-03).

**Type:** research

**Status:** resolved

Plan: [spec.md](../spec.md), [Architektur](../specs/architektur.md).

## Abnahmekriterien

- [x] Die Inbox ist über `definePlugin`, `defineMainPlugin` und `defineRendererPlugin` registriert ([Architektur](../specs/architektur.md) §2); `npm run check` läuft grün, ohne dass ein Test oder eine Lint-Regel geändert wurde (Vollständigkeit von `router.area`, `ContractApi`, `checkOutgoing`, Komponenten-Lint, Fake-API).
- [ ] Entfernen des Inbox-Eintrags aus der Liste entfernt Bereich, Routen, Seite, Befehle, Einstellungen und Texte, ohne eine andere gemeinsame Datei zu ändern. Nicht abgehakt: bei der Inbox nicht erfüllt (12 fremde Dateien unter `src/`, 13 fremde Tests; Ribbon, Seitenleiste, Statusleiste, Suche, Tray, Sessions, Beenden); beim Systemmonitor erfüllt, ohne fremde Datei unter `src/`. Die Inbox kommt nach den Behältern aus Ticket 05 (Ticket 08).
- [x] Ein zweiter kleiner Bereich ist zur Probe registriert; gezählt ist, wie viele gemeinsame Dateien sich dafür ändern (Ziel: höchstens eine, die Liste). Ergebnis: drei Listen (shared, Haupt, Renderer); die Prozessgrenze erzwingt drei, `satisfies` lässt einen fehlenden Teil scheitern.
- [x] Dauer der TypeScript-Prüfung vorher und nachher gemessen und notiert (gleich: 36,8 s gegen 36,7 s kalt).
- [x] Ergebnis unter `research/spike-02.md` mit Entscheidung: Plan aus der Architektur hält, oder was sich ändert. Der Spike-Branch wird nicht gemergt.

## Comments

2026-12-17 (Orchestrator): Ergebnis in [spike-02.md](../research/spike-02.md). Code auf Branch `feature/erweiterungen-02`, nicht gemergt. Plan hält mit 12 Abweichungen (Tickets 03 bis 05). Entscheidung des Nutzers: Der Systemmonitor wird die erste Kern-Erweiterung (Ticket 04), die Inbox kommt später in Ticket 08, nachdem Ticket 05 die Behälter schafft, die sie braucht.

Zeitrahmen ein bis anderthalb Tage. Scheitert eine Prüfung, gilt der Rückfall der Research: Registries je Rezept, Gerüst-Skill statt Host.
