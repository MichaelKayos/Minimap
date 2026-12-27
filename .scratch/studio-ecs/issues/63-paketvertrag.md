# 63: Deklarative Systeme samt Prüfbeispielen transportieren

**What to build:** Erweitere den Paketvertrag um gebundene Operatorversionen, Zeilen-IDs, Abhängigkeiten und lokale Beispiele ohne persönliche Auswahl.

**Type:** task

**Plan:** [Zielarchitektur](../../../docs/adr/0041-deklarative-entscheidungen.md) · [Umsetzungsfolge](../specs/autopilot.md#deklarative-systeme) · [Untersuchung](../research/deklarative-systeme.md)

**Blocked by:** 43, 54, 60

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Export und isolierter Import erhalten Reihenfolge, Ergebnis und Versionen.
  - Prüfung: critical · Das isolierte Zielprojekt liefert für den Testfall dieselbe Trefferzeile · manual
- [ ] Fehlende Operatoren ergeben vor Übernahme eine konkrete Lücke. Unbekannte ausführbare Inhalte werden nicht gestartet.
  - Prüfung: critical · Eine unbekannte Version unterbindet die Übernahme · manual
- [ ] Import ändert keine Aktivierung und überträgt keine Freigabe. Die bisherige Version bleibt nach Rücknahme verfügbar.
  - Prüfung: review · Vor und nach Import bleibt die Profilauswahl gleich · manual

## Comments

22.12.2026 · Die Vorgänger im Plan müssen vor der automatischen Abholung abgenommen sein.
