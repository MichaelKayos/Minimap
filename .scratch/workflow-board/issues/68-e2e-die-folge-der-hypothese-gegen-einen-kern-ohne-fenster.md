# 68: E2E: die Folge der Hypothese gegen einen Kern ohne Fenster

**What to build:** Eine Journey führt die Folge „Ticket anlegen, Ticket verschieben, Board lesen“ über die CLI gegen einen Kern ohne Fenster aus und hält das Ergebnis der Hypothese im Plan fest.

**Type:** task

**Blocked by:** 67, agenten-zugriff/46, agenten-zugriff/47, agenten-zugriff/35

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 4 · Entscheidungen 65, 67, 97

**Anforderungen:** A1, A3, A4

## Abnahmekriterien

- [ ] Die Journey startet `minimap serve --folder` gegen ein eigenes Profil, legt ein Client-Token an, bekommt `control` über die Rückfrage (der Test antwortet am Pseudo-Terminal), legt ein Ticket an, verschiebt es und liest das Board. Kein Fenster wird gezählt.
  - Prüfung: critical · E2E in der CI unter Linux; nach `docs/e2e-teststrategie.md` und `docs/howto/e2e-journey.md` · manual
- [ ] Der Abschnitt „Ziel“ des Plans nennt danach für den ersten Wert das Ergebnis mit Datum und Commit, und ob ein Gesicht eigenen Code brauchte.
  - Prüfung: review · Zeile im Plan · manual
- [ ] Ist die Hypothese widerlegt, meldet das Ticket das dem Nutzer in seinen Kommentaren und im Plan; es ändert keine anderen Tickets (Stopp-Regel).
  - Prüfung: review · Kommentar und Zeile im Plan · manual

## Comments
