# 68: Session-Eintrag und Register im Kern

**What to build:** Ein Register im Kern führt je Session einen Eintrag mit stabiler Minimap-Kennung und legt ihn als JSON im Profil ab.

**Type:** task

**Blocked by:** workflow-board/68

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 5 · Entscheidungen 7, 75, 97

**Anforderungen:** A9, A28

Hängt an workflow-board/68, weil die Schritte 5 bis 11 nach der Stopp-Regel erst nach dem Test der Hypothese beginnen (E97). Naht laut Plan: `src/main/providers/ownership.ts` und `src/main/sessions/session-events.ts` werden das Register. sessions/57 bis 62 und session-ereignisse/01 bis 07 sind gebaut (Stufe `verify`); dieses Ticket baut darauf auf und ersetzt sie nicht.

## Abnahmekriterien

- [ ] Der Eintrag liegt mit seinem Valibot-Schema in `src/shared/sessions/` und hat die Felder aus dem Abschnitt „Session-Kern“ des Plans (Kennung, Art, Backend, Ort, Herkunft, Halter, Lebenszyklus, Aktivität, Schreiber). Ein ungültiger Eintrag fällt beim Lesen weg.
  - Prüfung: standard · Unit-Test mit gültigen und ungültigen Einträgen · manual
- [ ] Das Register vergibt die Kennung beim Start und hält sie über `/clear` und Fortsetzen: Die Kennungen des Anbieters stehen als Kette am Eintrag.
  - Prüfung: standard · Test mit einem Wechsel der Anbieter-Kennung · manual
- [ ] Geschrieben wird bei Start, Ende und Wechsel des Besitzes, nicht bei jedem Wechsel der Aktivität, und nie synchron im Aufruf.
  - Prüfung: review · Test zählt die Schreibvorgänge über 100 Wechsel der Aktivität · manual
- [ ] Die Datei trägt ihre Fassung; eine Datei neuerer Fassung wird nie überschrieben (A28).
  - Prüfung: critical · Test mit einer Datei höherer Fassung · manual

## Comments
