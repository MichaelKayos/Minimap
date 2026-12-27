---
stage: verify
---

# 04: Seite Projektkarte

**What to build:** Ein Ribbon-Bereich „Projektkarte“ mit ganzer Seite: Zoom *Weit* und *Nah*, Bahnen je Idee, Status als Wort an jedem Knoten, Herkunft und Folgen der Auswahl mit Linien nur dafür, Details mit „Öffnen“, „n brauchen dich“ mit N, Übersicht mit Sichtfenster unten links, ausblendbar.

**Type:** task

**Plan:** Entscheidungen 1–6, 10, 15–18, 20–23, 25, 26 der [Spec](../spec.md); Clickdummy `prototype/projektkarte/` (Runde 2) und `research/projektkarte/critique-runde-1.md`.

**Blocked by:** 03

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Die Seite steht als Ribbon-Bereich und unter „Gehe zu“; sie liest nur und schreibt nichts.
  - Prüfung: critical · E2E öffnet die Seite über den Ribbon; das Protokoll der Schreibaufrufe bleibt leer · manual
  - Beleg: test · Die Electron-Journey öffnet das Ribbon und lässt Feature und Ticket unverändert. Der Routentest prüft, dass keine neue Projektbindung geschrieben wird. · e7740eee5
- [x] *Weit*: Spalten Idee, Feature, Stand mit Zahlen je Feature; das Feature trägt „n braucht dich“ oder „n offen“. *Nah*: Idee als Kopf der Bahn, Spalten Feature bis Pull Request, höchstens drei offene Sessions je Ticket, „+n“ und „n beendet“. `+` und `-` zoomen.
  - Prüfung: critical · Zustände wie im Clickdummy bei 1280 und 1030 px · studio
  - Beleg: manuell · Live-Prüfung bei 1280, 1030 und 700 Pixeln. Übersicht, Nahansicht und Liste zeigen dieselbe Auswahl. · e7740eee5
- [x] Eine Auswahl zeigt Herkunft und Folgen hell, Linien nur für sie, den Rest leiser; nichts rückt. Details nennen Art, Status als Wort, Anbieter, Agent, Herkunft und Folgen; „Öffnen“ und Doppelklick öffnen Session, Ticket, Board oder Worktree in ihrer Ansicht.
  - Prüfung: critical · Auswahl einer abgezweigten Session · studio
  - Beleg: test · ProjectMap.test.ts verfolgt die Herkunft einer abgezweigten Session. ProjectMapPage.test.ts prüft Board, fehlende Session und PR-Ziel. · e7740eee5
- [x] Unerkundet (Idee ohne Feature) gestrichelt und leiser, Pull Requests mit „Stand hh:mm“ und leiser, wenn älter als die letzte Abfrage; verworfene Ideen als „n verworfen“.
  - Prüfung: standard · Daten mit alter CI und verworfener Idee · studio
  - Beleg: test · Die Tests prüfen verworfene Ideen und veraltete PR-Stände. Lokale Dateien ohne Abrufzeit erhalten das Statuswort für unbekannte Zeit. · e7740eee5
- [x] Ein Tabstopp, Pfeile folgen Herkunft und Folgen, jeder Knoten wird in Worten angesagt; mit `prefers-reduced-motion` keine Bewegung; keine Farbe ohne Wort; kein Text unter 12 px.
  - Prüfung: critical · Komponententest: Tabstopp, Pfeile, `aria-label` je Knoten, keine Bewegung unter `prefers-reduced-motion`; `npm run live` mit Tastatur · manual
  - Beleg: test · Ein Tabstopp und die Pfeile sind im Komponententest geprüft. In der Live-App mit Enter das Ticket ausgewählt und zum selben Element zurückgekehrt. · e7740eee5
- [x] Die Übersicht unten links springt ohne Schwenk zu einer Bahn, zeigt „braucht dich“ als Wort und lässt sich ausblenden, gemerkt je Ordner.
  - Prüfung: standard · Ausblenden übersteht Neustart · manual
  - Beleg: test · Die Einstellungen je Ordner erhalten Übersicht und Liste. Der Komponententest öffnet die Präferenzen erneut und prüft einen zweiten Ordner. · e7740eee5
- [x] Mit 24 Features und 150 Sessions bleibt die Seite flüssig; Layout ohne Bibliothek für Graphen außer, was die App schon hat.
  - Prüfung: review · Messung mit Lastdaten in den Comments · manual
  - Beleg: befehl · 500 Messungen mit 24 Features und 150 Sessions unter Node 24.20.0. Index und Nahansicht zusammen im Median 0,13 ms, 95. Perzentil 0,23 ms, ohne DOM und IPC. · e7740eee5

## Comments

21.12.2026 · [CI für e7740eee5 bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50875348521) einschließlich Unit-Tests, Linux-E2E, Coverage und fallow. [Prüfprotokoll](../../studio-ecs/research/blocker-292.md). Im lokalen Gesamtcheck bestanden 23.600 Tests, der Lint-Schritt auf dem Vorabstand meldete „components/no-switch“ und „e2e/named-selectors“. Beide Stellen sind korrigiert, der vollständige Lint-Nachlauf, Build, Budget und das Änderungs-Audit bestanden. Keine persönliche Abnahme vorweggenommen.

21.12.2026 · Leistungsmessung in Node 24.20.0 mit 24 Ideen, 24 Features, 24 Tickets und 150 Sessions. Nach 50 Aufwärmdurchläufen 500 Durchläufe von indexMap und layoutMap in Nahansicht. Median 0,13 ms, 95. Perzentil 0,23 ms. Das misst die reine Berechnung, nicht DOM, Dateizugriffe oder Bildrate. Bei lokalen PR-Dateien ohne dokumentierte Abfragezeit bleibt der Zeitstand unbekannt. Netzwerkabfragen und dauerhafte PR-Verknüpfungen bleiben außerhalb dieser Ansicht.

- Manuelle Prüfung durch den Nutzer nach dem Bau: Abnahme der Seite in der App und ein Durchgang mit VoiceOver oder NVDA.

- 2026-12-20: Aus dem Grilling (Entscheidungen 1–6, 10, 15–18, 20–23). Entwurf: [Clickdummy](../prototype/projektkarte/README.md); die Komponenten ziehen beim Bau nach `src/renderer/src/components/project-map/`.
- 2026-12-20: Übergabe an den Autopilot.
