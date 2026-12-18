---
stage: verify
---

# 09: Browser-Ansicht mit Tableiste

**What to build:** Die Studio-Ansicht im Hauptbereich mit Tableiste, Navigation, Modusleiste, Gastfläche, Fehlerzuständen und Wiederherstellung nach Neustart (Q2, Q18), gebaut gegen den Port `BrowserHost` und seinen Fake; setzt die rechte Seitenleiste aus PR 20 voraus.

**Type:** task

**Blocked by:** 02 (die rechte Seitenleiste aus PR 20 ist im Branch)

**Status:** ready-for-agent

Bezug: [Spec](../spec.md) (S6), [Konzept](../specs/design-studio.md), [Spike 03](../research/spikes/03-webcontentsview-cdp.md) „Minimaler Adaptervertrag“ und „Folgen für die Tickets 09–14“, [ADR 0020](../../../docs/adr/0020-design-studio-zeigt-seiten-in-einer-webcontentsview-mit-cdp.md).

## Abnahmekriterien

- [x] Port `BrowserHost` (`src/main/ports/browser-host.ts`) mit `BrowserReason`, `DocumentRef`/`NodeRef` (`documentEpoch`) und `BrowserHostEvent` wie im Adaptervertrag aus Spike 03; Fake unter `tests/fakes/` mit denselben Gründen und Generationen.
- [x] Tabs öffnen, wechseln, schließen; Tastatur nach Konzept §4; höchstens 8 Tabs je Fenster, ein neunter ergibt `limit` als Wort.
- [x] Zurück, Vorwärts, Neu laden, Stopp und Adressfeld am Fake.
- [x] Die Gastfläche meldet ihr Rechteck in CSS-Pixeln mit steigender Generation bei `ResizeObserver`, `resize` und Wechsel von `devicePixelRatio`, ohne Zoom (Komponententest).
- [x] Jede HTML-Fläche der App über der Gastfläche (Dialog, HTML-Menü, überlagernde Leiste) läuft über `freeze` → Bild malen → `hide`, beim Schließen `thaw` und das Bild zwei Frames später weg; native Menüs (Kontextmenü, App-Menü) nicht (Test am Fake).
- [x] Fehlerflächen „Dev-Server nicht erreichbar“, „Adresse blockiert“ (`invalid-address`, `blocked-origin`), „Browser-Tab wurde beendet“ (`crashed`, auch wenn CDP danach nicht antwortet) per Fake auslösbar.
- [x] Esc im Gast (Ereignis `escape`) wirkt wie Esc in der App.
- [x] Offene Tabs (Prototyp, Route, Viewport) und ein Kommentar-Entwurf kommen nach Neustart je Umgebung aus den App-Daten zurück; Gastzustand (Cookies, Speicher) nicht.

## Comments

- 2026-12-12: nach Spikes 03–07 überarbeitet und triagiert. Neu aus Spike 03: Port und Fake entstehen hier (Ticket 10 baut den Electron-Adapter dazu), Meldung des Rechtecks mit Generation, Einfrieren für jede HTML-Fläche über der Seite statt nur für die Schublade aus Q11 (ersetzt durch N6). „Blockiert durch PR 20“ steht jetzt unter `Blocked by`.
- 2026-12-12: Entscheidungen S12–S16 des Nutzers eingearbeitet. Tabgrenze 8 (S14).
- 2026-12-12: gebaut in Welle 1 (Branch feature/design-studio-09, Commits 92139ee0 … 68f6bb6f; Merge 4044acc6), Prüfung am Ende. Gegen den Fake gebaut; Electron-Adapter folgt in 10, Einstieg und Folgen der Seitenleiste in 16, N6-Layout in 16.
- 2026-12-13: zur Prüfung (Übergabe feature/design-studio, Stand nach Merge von main #40 und #43). `npm run check`: 9992 Tests bestanden, 2 Zeitüberschreitungen unter Last (setup.test.ts, lint/typbasiert.test.ts), beide allein grün; Build, Budget und fallow grün. `npm run quality:change -- --base acf3455b`: keine neuen Befunde. E2E fake: 216 bestanden, 1 übersprungen (Canvas-Fall einmal in CI Windows 1/3 rot, lokal grün). E2E real (`--stage=real`): 31/31 vor der Politur. Politur gegen den Clickdummy bei 1280 und 1030 px (ein Primärknopf je Ansicht, Fehler rot, Dialoge einheitlich). Alle Kriterien erfüllt.
