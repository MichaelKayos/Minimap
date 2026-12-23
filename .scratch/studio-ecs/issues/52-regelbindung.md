---
stage: verify
---

# 52: Lokale Aktivierung an die geprüfte Fassung binden

**What to build:** Die Profilauswahl bindet die wirksame Kopie an Systemfassung, Tabelleninhalt und Abstand. Der Projektverlauf bleibt unverändert.

**Type:** task

**Plan:** [Zielarchitektur](../../../docs/adr/0041-deklarative-entscheidungen.md) · [Umsetzungsfolge](../specs/autopilot.md#deklarative-systeme) · [Untersuchung](../research/deklarative-systeme.md)

**Blocked by:** 12, 50

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Aktivieren speichert die Bindung im Profil. In einer zweiten Umgebung und nach Zurücksetzen gilt die Vorgabe.
  - Prüfung: critical · Nach Aktivierung in A gilt in B weiterhin der Standard · manual
  - Beleg: test · product-model.test.ts speichert, aktiviert und setzt die Kopie in einer temporären Umgebung zurück. Die zweite bleibt beim Original. · 819066e77
- [x] Fehlender oder fremder Stand einer neuen Auswahl führt zur Vorgabe. Die Modellansicht zeigt keine aktive Kopie.
  - Prüfung: critical · Eine ersetzte Inhaltskennung liefert active=null und behält die Kopie · manual
  - Beleg: test · Falscher Fingerabdruck, unvollständiges Format 2 und unbekannte Profilversion ergeben keine aktive Auswahl. · 819066e77
- [x] Die bisherige Profilauswahl bleibt mit Tabelle 1.0 lesbar. Erst erneute Aktivierung schreibt die neue Form.
  - Prüfung: review · Lesen ändert die alte Auswahl nicht, Aktivieren schreibt Format 2 · manual
  - Beleg: test · Die alte Profilauswahl bleibt nach dem Lesen unverändert. Eine ausdrückliche Aktivierung erneuert die Inhaltsbindung. · 819066e77

## Comments

22.12.2026 · In #292 begonnen. Prüfung am gemeinsamen Stand.

22.12.2026 · [CI für 819066e77 bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50989514474). 24.345 Tests bestanden, 30 übersprungen. Frühere Läufe meldeten TS2379 in RuleVariants.vue, die Komplexität der Vorlage und den deutschen Textanker in model-evidence.ts. Lokal überschritt EnvironmentView.ssr.test.ts die Frist von 5.000 ms. Im Nachlauf bestanden alle 48 Tests der vier betroffenen Dateien. [Nachweise](../research/deklarative-systeme.md#prüfläufe-des-durchstichs).
