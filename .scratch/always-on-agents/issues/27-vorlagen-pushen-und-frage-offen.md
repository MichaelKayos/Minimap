# 27: Vorlagen: pushen, Draft-PR und *Frage offen*

**What to build:** Die Vorlagen „Automatisch umsetzen“ und „Bug automatisch beheben“ pushen ihren Branch als ersten Schritt, öffnen am Ende einen Draft-PR in den Feature-Branch und schreiben ohne Fenster eine Frage ins Ticket statt zu warten; der Verlauf kennt *Frage offen*.

**Type:** task

**Blocked by:** the-minimap-cli/01

**Status:** ready-for-agent

Plan: [specs/rechneruebergreifend.md](../specs/rechneruebergreifend.md), Q90, Q99.

## Abnahmekriterien

- [ ] Eingebaute Vorlagen (de, en) und `.minimap/templates/automatisch-umsetzen.md`: Push des Branches als erster Schritt, Draft-PR in den ausgecheckten Branch des Hauptordners am Ende.
  - Prüfung: review · Vorlagentext gegen Q90 · manual
- [ ] Ohne Fenster (Hinweis im Auftrag, wenn der Wächter im Modus ohne Fenster läuft): Frage als Zeile `**Frage:**` unter `## Comments` (fest in beiden Sprachen, wie `CHECK_RED_LINE`), pushen, PR ergänzen, enden.
  - Prüfung: standard · Unit-Test der Marke · manual
- [ ] Verlauf: neues Ergebnis `question-open` *Frage offen*, erkannt an einer neuen Zeile `**Frage:**` wie bei *Check rot* (Q41); Wörter in beiden Katalogen.
  - Prüfung: standard · Unit-Tests von `runs.ts` · manual

## Comments

2026-12-19: Übergabe an den Autopilot.
