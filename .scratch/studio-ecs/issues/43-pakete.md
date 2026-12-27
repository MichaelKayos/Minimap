# 43: Pakete exportieren und isoliert erproben

**What to build:** Eine Erweiterung verpackt Definitionen, Varianten, Abhängigkeiten, Beispiele, Lizenz, Rechtebedarf und Prüffälle als versioniertes Paket.

**Type:** task

**Plan:** [Entscheidungen D3, D15](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md) · [App, Kern und Plugins](../../architecture/specs/plugin-app-core.md)

**Blocked by:** 12, 23, 34, 39

**Status:** ready-for-agent

## Umsetzungsschnitt

Aus einer freigegebenen Definition ein deklaratives Paket mit Manifest, Versionsbindungen und Beispielen erstellen. Vor Aktivierung im zweiten Testprofil importieren. Ausführbare Fremdmodule und echte Projektdaten im Paket ablehnen.

Über 34 gilt der in erweiterungen/51 geprüfte Lesepfad auch für importierte Anzeigen. Der Import eines fremden Pakets ändert weder aktive Eingriffe noch Freigaben.

## Abnahmekriterien

- [ ] Vor dem Export sind alle Dateien sichtbar. Private Quellen, Instanzen, Tokens und lokale Freigaben fehlen auch in verschachtelten Referenzen.
  - Prüfung: critical · Die Vorschau enthält keine private Referenz · manual
- [ ] Ein zweites Profil prüft und simuliert das Paket ohne Aktivierung. Kollisionen, unbekannte Schemas und fehlende Abhängigkeiten zeigen konkrete Gründe.
  - Prüfung: critical · Vor Zustimmung läuft kein Code aus dem Paket · manual
- [ ] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Export und Import der Prüfungserweiterung zwischen zwei Profilen mit privater Referenz und deaktiviertem Anbieter · manual

## Comments

21.12.2026 · Übergabe an den Autopilot. Deklarative Pakete ohne Fremdcode.
