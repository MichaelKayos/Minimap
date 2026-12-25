---
stage: verify
references:
  - .scratch/app-rahmen/specs/tabs.md
  - docs/adr/0049-tabs-im-hauptbereich.md
---

# 92: Tab-Leiste mit losem Tab

**What to build:** Über dem Hauptbereich steht die Leiste der Tabs (32 px, immer sichtbar). Was Ribbon, Seitenleiste, Gehe zu, Suche, Kacheln und Explorer öffnen, kommt in den losen Tab (kursiv) und ersetzt dessen Inhalt; aus einem Workspace heraus bleibt der Workspace als eigener Tab stehen. Die behaltene Anordnung (`parked`) und die Detailansicht als eigene Betriebsart entfallen.

**Type:** task

**Blocked by:** 91

**Status:** ready-for-agent

## Ausgangslage

Plan: Entscheidungen 1, 2, 5, 12, 13, 15, 16; Clickdummy [`prototype/tabs/`](../prototype/tabs/README.md). Heute: `openDetail` und `park` in `main-view.ts`, `use-item-detail.ts`, `ItemDetailView.vue`, `LayoutArea.vue` (Teleport in die Detailfläche), `use-ribbon-areas.ts`. Teilen im losen Tab macht ihn zum Workspace-Tab (wie heute `arrangeFromDetail`).

## Abnahmekriterien

- [x] Die Leiste ist eine `tablist` mit einem Tabstopp: Pfeiltasten, Pos1, Ende, Aktivieren mit Enter oder Leertaste, Entf schließt, Umschalt+F10 öffnet das Kontextmenü; Name je Tab mit Titel, Art und „Tab n von m“
  - Prüfung: standard · Komponententest mit Tastatur, Ansage im Namen · studio
- [x] Workspace → Feature Backlog → Session eines Tickets → Klick auf den Workspace-Tab zeigt die drei Felder wie zuvor, ohne Zurück und ohne Umschalter
  - Prüfung: standard · E2E-Journey · manual
- [x] Ein Klick aus Ribbon, Seitenleiste, Suche, Kachel oder Explorer ersetzt den Inhalt des losen Tabs; gibt es keinen, entsteht er rechts neben dem aktiven Tab; Workspace-Tabs werden nie ersetzt
  - Prüfung: standard · Unit-Test der Regeln, E2E für Kachel und Explorer · manual
- [x] Mod+Klick, Mittelklick und „In neuem Tab öffnen“ öffnen einen festen Tab; „Tab behalten“ und Doppelklick machen den losen Tab fest; Teilen im losen Tab macht ihn zum Workspace-Tab
  - Prüfung: standard · Komponententest · manual
- [x] Steht das Ziel schon in einem Tab (Session, Datei, Seite mit gleichem Schlüssel), kommt dieser Tab nach vorn und es entsteht keiner
  - Prüfung: standard · Unit-Test · manual
- [x] Die Seitenleiste folgt dem vorderen Tab wie heute dem Hauptbereich; der Bereich Workspace im Ribbon bringt den zuletzt benutzten Workspace-Tab nach vorn
  - Prüfung: standard · Unit-Test von `followedArea` · manual
- [x] `parked`, `detail` als eigene `View`-Art und die Detailfläche sind entfernt; Overlays aus der Git-Leiste öffnen im losen Tab
  - Prüfung: review · Code-Review, keine Verweise mehr · manual
- [x] Texte aus dem Katalog de und en; keine erklärenden Sätze oder Tooltips; DESIGN.md-Regeln (kein Schatten, Wort neben Farbe)
  - Prüfung: standard · Sichtprüfung gegen DESIGN.md, Detektor ohne Befund · studio
- [x] `npm run check:fast`, betroffene E2E und `npm run quality:change` grün; CI grün
  - Prüfung: standard · CI grün auf dem Commit · manual

## Comments
- 2026-12-20: Clickdummy [`prototype/tabs/`](../prototype/tabs/README.md) im echten Fenster der App: Leiste, loser Tab, ein Zuhause, Workspace-Tab durch Teilen, braucht dich, Überlauf und „Alle Tabs“. Vom Nutzer angenommen am 2026-12-20.
- 2026-12-20: Übergabe an den Autopilot.
- 2026-12-22: Gebaut in Welle 2 in drei Teilen, Prüfung am Ende. A Modell und Wege (9ed25472d, 687caf7c5, 9bc19f469, 799a69953, bf6c94b7a): Öffnen geht in den losen Tab, `parked` und die Detailansicht entfallen, die behaltene Anordnung ist der zuletzt benutzte Workspace-Tab (Entscheidung 20). B Leiste (f537f67cf, 4fcedf122, 773e2f862, 7a624e177, 08391b32c): `TabBar.vue`, Texte in `i18n/*/tabs.ts`, „In neuem Tab öffnen“ per Mod+Klick, Mittelklick und Menü; im Explorer bleibt Mod+Klick Auswahl, dort nur Mittelklick und Menü. C E2E (3299be539, 94b8e01ed, ad7b43cf0): Journeys in Job 06 und 11 umgestellt, neue Journey Workspace → Board → Session → Workspace-Tab. Geänderte Sicht: Zurück aus einem Workspace mit ungespeicherter Datei in einen Stand mit einem Feld fragt jetzt (die Datei verlässt das Fenster wirklich). Offen für 94: Entscheidung 22 (neue Session aus dem Raster geht noch in den behaltenen Workspace-Tab).
- 2026-12-23: In die Prüfspalte. Gesamtstand 2026-12-23: CI grün auf f58974b25 (Prüfungen 51191213128: Unit-Tests mit Coverage, fallow, ESLint, Typprüfung, Linux-E2E der betroffenen Specs, Probe Entfernen für alle neun Erweiterungen); `npm run quality:change` gegen main ohne neuen Befund; lokal je Welle die Unit-Tests der berührten Ordner und eingeschränkte Typprüfung (der volle `check:fast` passt nicht in den Speicher dieses Rechners), E2E lokal für Job 02, 06, 08, 11. Drei Reviews (Spezifikation, Zusammenspiel, Standards) mit Befunden P0/P1 behoben. Alle Kriterien erfüllt.
