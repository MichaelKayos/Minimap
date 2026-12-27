---
stage: verify
---

# 39: Eigenschaften und Aktionen im Detail untersuchen

**What to build:** Jede Komponente und jedes System hat eine eigene adressierbare Detailansicht unter Eigenschaften beziehungsweise Aktionen. Die technische Ansicht ergänzt den kanonischen Typ.

**Type:** task

**Plan:** [Entscheidungen D1, D3](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 10, 37

**Status:** ready-for-agent

## Umsetzungsschnitt

Jede einzelne Komponente unter Eigenschaften und jedes System unter Aktionen direkt adressierbar machen. Verwendungen in beide Richtungen auflösen. Bei fehlender Erweiterung den Verweis erhalten und keine Ausführung anbieten.

## Abnahmekriterien

- [x] Von einer Eigenschaft führen Verweise zu nutzenden Objekten, Systemen und Testfällen. Von einer Aktion sind Ein- und Ausgaben, Ereignisse, Wirkungen und Eigentümer erreichbar.
  - Prüfung: standard · Der Weg von Status zur Freigabe und zurück bleibt durchgängig · studio
  - Beleg: test · ProductStudio.test.ts folgt vom Status zur Freigabe und zurück. Der angezeigte Testgraph hat fünf typisierte Schritte einschließlich Bestätigung. · be7dac10f
- [x] An einer fehlenden oder veralteten Definition bleibt die Herkunft sichtbar. Rückkehr erhält Objekt, Eintrag und Filter. Beispieldaten sind erkennbar.
  - Prüfung: standard · Eine fehlende Aktion wird mit Herkunft angezeigt · studio
  - Beleg: test · RuleVariants.test.ts kennzeichnet unlesbare Gruppen. ProductStudio.test.ts prüft die Rückkehr zur gewählten Eigenschaft bei erhaltenem Suchfilter. · be7dac10f
- [x] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Studio-Rundgang von Kundenanfrage über Status zur Freigabeaktion und zurück, zusätzlich nur mit Tastatur · studio
  - Beleg: manuell · Tastaturprüfung in der Live-App mit 700, 1030 und 1280 Pixeln. Der Rückweg stellt den Filter „Status“ und dieselbe Feldkennung wieder her. Beim Wechsel zur Liste erhält die Auswahl den Fokus. · be7dac10f
  - Beleg: screenshot · ![Freigabe aus der Status-Eigenschaft](assets/39-bausteindetails-1.png) · b32005673
  - Beleg: screenshot · ![Prüfgraph ohne produktive Aktivierung](assets/39-bausteindetails-2.png) · 6c16bdc8b
  - Beleg: screenshot · ![Rückweg bei 700 Pixeln](assets/39-bausteindetails-3.png) · b32005673

## Comments

21.12.2026 · [CI auf be7dac10f bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50858105796), einschließlich Linux-E2E, Coverage und fallow. [Prüfprotokoll mit Nachläufen](../../studio-ecs/research/umsetzung-292.md). Lokaler Gesamtcheck auf 3bd48d156 mit „EnvironmentView.worktree-diff.test.ts · Test timed out in 5000ms“, einzeln 14/14 bestanden. Windows-E2E auf 0e508a790 mit „ticket-weiterschieben · locator.click: Timeout 30000ms exceeded“, Datei erneut 3/3 bestanden. Keine Zeitgrenze geändert. Im ersten CI-Lauf meldete studio-vergleich.e2e.mjs „Expected: focused, Received: inactive“. Die Wiederholung der betroffenen CI-Gruppen auf demselben Commit bestand. Die persönliche Abnahme bleibt offen.

21.12.2026 · f33990595 und 857a4cac9 · Eigenschaft, Aktion, Beispiel und Benutzerdefinition haben getrennte Detailseiten in der Bibliothek. Der technische Name steht hinter der technischen Ansicht.

21.12.2026 · Übergabe an den Autopilot. Detail und Rückweg über stabile Bezüge.
