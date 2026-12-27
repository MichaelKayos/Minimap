---
stage: verify
---

# 24: Visualisierung aus der Produktidee vorschlagen

**What to build:** Eine freie Idee und eine ausdrückliche Kontextauswahl erzeugen einen strukturierten Agentenvorschlag mit Modellbezügen, offenen Annahmen und Vorschau.

**Type:** task

**Plan:** [Entscheidungen D1, D5, D9, D16](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 04, 10, 13

**Status:** ready-for-agent

## Umsetzungsschnitt

Die bestehende Ideation im Studio mit einem typisierten Vorschlag für die gewählte Modellbasis verbinden. Nur das jüngste Ergebnis darf die Vorschau ändern. Die Tests liefern zeitversetzte Antworten über einen Fake. Kein Zugriff auf unbestätigten Projektkontext. Für 26 den lokalen Vergleich zweier Vorschläge über 04 vorbereiten. Beide nennen Verfasser, Rolle, Ziel, Basisrevision und Änderung. Die Auswahl des zweiten bleibt nach dem Konflikt zur erneuten Prüfung erhalten. Keine Zustellung oder verteilte Übernahme.

## Abnahmekriterien

- [x] Weiteres Tippen entwertet ältere Antworten. Der Agent liest nur bestätigte Quellen. Kein Vorschlag startet Agentenarbeit außerhalb des Entwurfs.
  - Prüfung: standard · Die ältere Antwort ändert die aktuelle Vorschau nicht · studio
  - Beleg: test · IdeaModel.test.ts verwirft vertauschte Antworten und sendet Typnamen erst nach Auswahl. model-proposals.test.ts prüft die einmalige Zustimmung und einen Umgebungswechsel. · be7dac10f
- [x] Übernehmen, teilweise Übernahme, Verwerfen und Rücknahme zeigen den Unterschied zur Ausgangsfassung. Zwei lokale Vorschläge zur gleichen Revision sind mit Verfasser, Rolle, Ziel und Änderung vergleichbar. Nach Übernahme des ersten bleibt der zweite ohne erneute Anwendung zur Prüfung ausgewählt.
  - Prüfung: standard · Zwei lokale Vorschläge ändern den Stand nur einmal. Der zweite bleibt bei Konflikt ausgewählt · studio
  - Beleg: test · IdeaModel.test.ts prüft die Teilübernahme und die veraltete zweite Auswahl. product-model.test.ts lässt von zwei gleichzeitigen Änderungen nur eine zu. · be7dac10f
- [x] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Studio-Test mit zwei vertauschten Antworten, ungültigem Vorschlag und privater Quelle · studio
  - Beleg: test · Mit zwei lokalen Vorschlägen in der App einen Typ angelegt. Agentenzugriff nur über den isolierten Testanbieter geprüft. Keine echte Teamübergabe. · be7dac10f

## Comments

21.12.2026 · [CI auf be7dac10f bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50858105796), einschließlich Linux-E2E, Coverage und fallow. [Prüfprotokoll mit Nachläufen](../../studio-ecs/research/umsetzung-292.md). Lokaler Gesamtcheck auf 3bd48d156 mit „EnvironmentView.worktree-diff.test.ts · Test timed out in 5000ms“, einzeln 14/14 bestanden. Windows-E2E auf 0e508a790 mit „ticket-weiterschieben · locator.click: Timeout 30000ms exceeded“, Datei erneut 3/3 bestanden. Keine Zeitgrenze geändert. Im ersten CI-Lauf meldete studio-vergleich.e2e.mjs „Expected: focused, Received: inactive“. Die Wiederholung der betroffenen CI-Gruppen auf demselben Commit bestand. Die persönliche Abnahme bleibt offen.

21.12.2026 · bb998bd02, 0da893efc und cb5e92581 · Zwei lokale Vorschläge über die Studio-Idee vergleichen. Optional nach ausdrücklicher Freigabe Claude im isolierten Einmallauf anfragen. Der Dialog nennt die vollständigen Nutzdaten. Keinen gewöhnlichen Projektlauf als Ersatz starten. Die Adapterprüfung verwendet zeitversetzte Antworten und einen Testanbieter. Keine Teamübergabe und kein echter Anbieteraufruf in der Prüfung.

21.12.2026 · Übergabe an den Autopilot. Modellantworten mit Testadapter reproduzierbar.
