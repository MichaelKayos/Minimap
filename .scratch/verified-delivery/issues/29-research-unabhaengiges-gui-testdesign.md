# 29: Unabhängiges GUI-Testdesign für Agentenarbeit evaluieren

**What to build:** Untersuchen, ob konkret vorab definierte fachliche Testszenarien und eine unabhängige Prüfsession GUI-Fehler besser finden als ein freier Agenten-Testauftrag.

**Type:** research

**Status:** needs-triage

## Anlass und Bezug

Individualsoftware – Wochenbriefing, 21.12.2026 (Ausgabe 02): [SWE-sweep-GUI: Long-Horizon GUI Software Testing for Coding Agents](https://arxiv.org/abs/2612.23840), 15.12.2026 (Preprint).

Der Benchmark untersucht autonomes Testdesign für echte Linux-Desktop-Anwendungen und beschreibt erhebliche Unterschiede bei freier Suche und konkret vorgegebenen Auslöseszenarien. Das ist kein Leistungsnachweis für Minimap, Windows oder macOS.

Bezug: [Unabhängige Review (09)](09-unabhaengige-review.md), [Prüfplan (16)](16-pruefplan.md), [Geführte Prüfung (17)](17-gefuehrte-pruefung.md), [Nutzertest (25)](25-nutzertest.md), [E2E-Teststrategie](../../../docs/e2e-teststrategie.md), [Agenten-Zugriff, Draft #280](https://github.com/MichaelKayos/Minimap/pull/280).

Vorgeschlagene Priorität: P1 – Qualität der bestehenden Abnahme, nicht neue Review-Oberfläche.

## Research-Fragen

- Welche Qualität entsteht durch Testentwurf vs. reine Testausführung, und welche typischen fachlichen, visuellen und Zustandsfehler werden übersehen?
- Wie können RE/PO/QA einen Prüfplan unabhängig vom implementierenden Agenten festlegen, ohne dessen Selbstbewertung als Referenz zu übernehmen?
- Welche Ergebnisse müssen als ungeprüft oder nicht reproduzierbar markiert werden, und welche Fälle erfordern einen Menschen?

## Abnahmekriterien

- [ ] Benchmark-Methodik, Befunde, Auslösebedingungen und Übertragungsgrenzen sind aus dem Preprint zusammengefasst; Hypothese und Metriken vor dem Versuch festgehalten.
- [ ] Mindestens sechs GUI-Szenarien aus bereits vorhandenen Journeys, ergänzt um bekannte oder absichtlich eingebaute Fehler, sind mit erwarteten Ergebnissen und unabhängiger Referenz beschrieben (z. B. Fokus, Fehlermeldung, Persistenz, Worktree-/Ticket-Zustand); keine Änderungen an main.
- [ ] Ein begrenzter A/B-Vergleich (freier Prüfauftrag vs. vorab fixierte Szenarien; gleiche Ausgangsrevision, Budget- und Werkzeuggrenzen) ist in isolierter Testumgebung durchgeführt oder mit Gründen und ausführbarem Prüfprotokoll vorbereitet. Gemessen: erkannte Referenzfehler, Fehlalarme, ungeprüfte Fälle, Zeit; keine Anbieterläufe ohne Freigabe.
- [ ] Empfehlung zeigt konkrete Ergänzungen der bestehenden Prüfplan-/Review-Vorlagen, welche Fehlerklassen menschliche Prüfung benötigen und welche Evidenz für Freigabe genügt; weder Nutzerstudie 25 noch Implementierung 09/16/17 duplizieren.

## Ergebnis und Abgrenzung

`research/gui-testdesign/ergebnis.md` mit Versuchsanordnung, Szenarien, Befundmatrix und Vorschlag. Das Ergebnis enthält beobachtete Fakten, Interpretation, Evidenzstärke, Grenzen und offene Entscheidungen getrennt. Nur Research; keine Produktcodeänderung, keine automatische Beauftragung oder Freigabe. Folge-Tickets erst nach Triage.

## Comments

- 2026-12-21: Als Research-Vorschlag aus den Montags-Reports (Ausgaben 01/02) erfasst. Quellenlinks aus der Nachsicht der öffentlich zugänglichen Primärquellen; keine fertige Recherche oder Umsetzungsentscheidung.
