# 46: Marktplatz für deklarative Pakete

**What to build:** Herausgeber können ein geprüftes Paket nach ausdrücklicher Bestätigung veröffentlichen. Nutzer finden Herkunft, Versionsverlauf, Rechte, Vorschau und Rückrufhinweise.

**Type:** task

**Plan:** [Entscheidungen D6, D15](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 44, 45

**Status:** needs-info

## Umsetzungsschnitt

Nur den in 45 freigegebenen Katalog und Transport verwenden. Lokaler Import und Paketprüfung bleiben die einzige Installation. Prüfen in einer isolierten Testumgebung ohne öffentliche Veröffentlichung.

## Abnahmekriterien

- [ ] Vorschau und Download beziehen sich auf dieselbe Fassung. Eine Nutzerin installiert über denselben Importweg wie bei einer lokalen Datei. Keine Aktivierung ohne Einwilligung.
  - Prüfung: critical · Angezeigte und installierte Fassung stimmen überein · studio
- [ ] Gesperrte Fassungen sind nicht neu installierbar. Der lokale Editor und die Bibliothek bleiben bei Dienstausfall funktionsfähig.
  - Prüfung: critical · Bei Dienstausfall funktioniert die lokale Bibliothek · studio
- [ ] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Ende-zu-Ende in einer Testumgebung mit zwei Identitäten, Offlinebetrieb und Widerruf · studio

## Comments

21.12.2026 · Zurückgestellt. Betrieb und Transport hängen vom Ergebnis 45 ab. Vor Implementierung Dienst, Endpunkte und autorisierte Testumgebung festlegen.
