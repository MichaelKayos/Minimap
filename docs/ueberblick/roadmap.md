# Roadmap

Was Minimap als Nächstes besser macht. Ein Vorhaben gilt, sobald unter „Entschieden“ steht, wann und von wem; ohne ist es ein Vorschlag. Den Fortschritt zeigt `npm run ueberblick`.

## Jetzt

### Minimap rund machen

**Warum:** Wer Minimap baut, soll gern damit arbeiten. Erst wenn es im eigenen Alltag trägt, lohnt es sich, Fremde einzuladen.

**Fertig, wenn:** Luis85 und MichaelKayos arbeiten eine Woche nur mit Minimap, ohne wegen eines Fehlers ins Terminal oder in einen Editor auszuweichen.

**Entschieden:** 2026-12-24 · Luis85

**Gehört dazu:** `bugs`, `ohne:testarchitektur`

### Gebautes abnehmen

**Warum:** Agenten bauen schneller, als jemand abnimmt. Solange der Stapel wächst, weiß niemand, was wirklich fertig ist.

**Fertig, wenn:** Weniger als 200 Tickets warten auf Abnahme.

**Entschieden:** 2026-12-24 · Luis85

**Gehört dazu:** `alle`

### Agenten und Mensch arbeiten über Minimap zusammen

**Warum:** Agenten sollen dort zeigen, fragen und erklären, wo der Mensch ohnehin arbeitet, statt in langen Texten im Terminal. Begonnenes läuft zu Ende; Neues beginnt erst, wenn Minimap rund ist.

**Fertig, wenn:** Die vier genannten Pull Requests sind gemergt.

**Entschieden:** 2026-12-24 · Luis85

**Gehört dazu:** `agenten-zugriff`, `agent-inbox`, `agent-driven-interactions`, #343, #351, #352, #353

## Danach

### Erster öffentlicher Release

**Warum:** Bisher gibt es nur Betas. Erst mit einem Release zeigt sich, ob Minimap fremden Nutzern hilft.

**Fertig, wenn:** Jemand, der Minimap nicht kennt, installiert es ohne Hilfe und startet die erste Session.

**Entschieden:** 2026-12-24 · Luis85

**Gehört dazu:** `epic:early-access-release`, `epic:releasing-and-publishing`

### Der Autopilot übernimmt mehr

**Warum:** Freigegebene Arbeit soll ohne Klick bis zur Prüfung laufen. Das lohnt sich erst, wenn das Abnehmen nachkommt.

**Fertig, wenn:** Mehrere Autopiloten arbeiten nebeneinander, ohne sich zu stören, und ein Ereignis an einem Pull Request startet die passende Arbeit.

**Gehört dazu:** `epic:autopilot`, #333

### Von unterwegs weiterarbeiten

**Warum:** Lange Läufe enden oft, wenn niemand am Rechner sitzt. Laufende Sessions lassen sich schon vom Handy bedienen, neue dort noch nicht starten.

**Fertig, wenn:** Vom Handy aus ist zu sehen, was wartet, und eine Antwort ist möglich.

**Gehört dazu:** #306, #358

### Mehrere Konten je Projekt

**Warum:** Das Konto lässt sich schon je Session oder Ordner wählen. Wer beruflich und privat arbeitet, will es je Projekt nur einmal festlegen.

**Fertig, wenn:** Ein Projekt merkt sich sein Konto, und jede neue Session nutzt es.

**Gehört dazu:** `mehrere-konten`, #356

## Später

### Studio: von der Idee zum prüfbaren Auftrag

**Warum:** Ein Einfall soll ausprobiert werden können, bevor jemand Code schreibt. Noch ist offen, ob der Grund einer Entscheidung die Übergabe übersteht.

**Fertig, wenn:** Eine Idee aus dem Studio wird gebaut, und der Grund steht noch im Ergebnis.

**Gehört dazu:** `studio-ecs`, #331, #163

### Mit anderen zusammen arbeiten

**Warum:** Teams teilen heute nur die Dateien im Repository. Was darüber hinaus nötig ist, ist nicht entschieden.

**Fertig, wenn:** Entschieden ist, was ein Team in Minimap gemeinsam sieht.

**Gehört dazu:** #72, #336

## Nicht

### Ein vollständiger Code-Editor

**Warum:** Minimap steuert Agenten; zum Programmieren von Hand gibt es Editoren (PRODUCT.md). Das gilt dauerhaft.

**Entschieden:** 2026-12-24 · Luis85

### Sessions in der Cloud

**Warum:** In Version 1 läuft alles auf dem eigenen Rechner (PRODUCT.md). Danach ist es wieder offen.

**Entschieden:** 2026-12-24 · Luis85
