---
stage: verify
---

# 55: Eingaben und Operatoren aus dem Vertrag ableiten

**What to build:** Leite aus einem versionierten Operatorenkatalog Feldtyp, zulässige Werte und Bedienelement ab. Beginne mit Zahlenvergleich und Wahrheitswert der Markierungsregel.

**Type:** task

**Plan:** [Zielarchitektur](../../../docs/adr/0041-deklarative-entscheidungen.md) · [Umsetzungsfolge](../specs/autopilot.md#deklarative-systeme) · [Untersuchung](../research/deklarative-systeme.md)

**Blocked by:** 49, 51

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Eine zusätzliche zulässige Zahlenbedingung erscheint ohne neuen Vue-Zweig in Tabelle und Formular.
  - Prüfung: critical · Die zusätzliche Bedingung erhält ihren Feldtyp aus dem Katalog · studio
  - Beleg: test · MarkingCatalog.test.ts fügt eine Bedingung über Daten hinzu. Der zweite Treffer erhält den neuen Grenzwert im Formular und in der Erklärung. · 68bf09d3b
- [x] Falscher Operand und nicht verfügbare Version werden am Feld erklärt und erreichen den Auswerter nicht.
  - Prüfung: critical · Ein Text an einem Zahlenanschluss erzeugt vor dem Vergleich einen Feldfehler · studio
  - Beleg: test · Eine unbekannte Operatorversion und ein Text im Zahlenfeld verhindern den Vergleich. Fehler an beiden Abstandseingaben sperren Aktivierung und Simulation gemeinsam. · 68bf09d3b
- [x] Parametergrenzen und Fehlermeldungen stimmen in Validator und beiden Sprachfassungen überein.
  - Prüfung: review · Derselbe Grenzwert wird im Formular und über den direkten Aufruf abgewiesen · studio
  - Beleg: test · Die Grenzen 0 bis 100 und die Auflösung in Zehnteln werden im Vertrag und Formular geprüft. Beide Kataloge enthalten den Hinweis zur Grenze. · 68bf09d3b

## Comments

22.12.2026 · [CI für 68bf09d3b bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/51003981454). Lokaler Vorlauf mit TS2345 und acht fehlgeschlagenen Tests während der Integration. Im Nachlauf bestanden alle 40 Tests der fünf erneut geprüften Dateien. [Prüfprotokoll und Grenzen](../research/revisionen-und-regeln.md#prüfung-der-integration).

22.12.2026 · Die Vorgänger im Plan müssen vor der automatischen Abholung abgenommen sein.
