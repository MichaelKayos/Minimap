# 23: Auftrag im Agenten-Chat zustellen

**What to build:** Den Auftrag an eine Agenten-Session als Chat-Nachricht mit je einem Chip pro Rückmeldung senden; die Seitenleiste zeigt den Chat (N1, N2, N5).

**Type:** task

**Blocked by:** 17, PR 20 (Pakete B, E und F der nativen Agenten-Sessions)

**Status:** needs-triage

Bezug: [Spec](../spec.md), [Recherche](../research/README.md), Konzept „Native Agenten-Sessions“ (PR 20, `.scratch/native-agent-sessions/spec.md`)

## Abnahmekriterien

- [ ] Auswahl in der Spalte erzeugt im Composer je Rückmeldung einen Chip mit Nummer; einzeln entfernbar; die Nachricht verweist auf `handoffs/<id>.md`.
- [ ] „Zugestellt“ erst, wenn der Anbieter den Lauf angenommen hat; Verbindungsverlust davor zeigt „Unklar“ ohne automatische Wiederholung.
- [ ] Session *läuft* oder *braucht dich*: „Wartet“ über der Eingabe, „Zurückhalten“; Versand bei *frei* über den normalen Start.
- [ ] Profil „Nur lesen“: Vorschau zeigt das Profil als Wort, „Senden“ ist aus; keine Vorab-Erlaubnis für die Auftragsdatei (N12).
- [ ] Ohne Fortsetzbarkeit beim Anbieter „Neue Session …“ statt „Fortsetzen und senden“.
- [ ] Chat, Erlaubnis-Karte, Rückfrage und Eingabe bei 380 px Breite bedienbar.

## Comments
- 2026-12-12: PR 34 (native Agenten-Sessions, Codex-Abo, TanStack-AI-Chat) ist offen. Entscheidung des Nutzers: erst diesen Lauf (18, 19, 24, 20, Prüfung) abschließen, danach auf PR 34 aufbauend 23 sowie die Chat-Teile von 15 (N6, Reiter „Chat“), 16 (Agenten-Chat folgt dem Tab) und N9 (bevorzugte Session-Art) als Folgearbeit.
- 2026-12-19: ollama-integration/18 und /19 bauen auf diesem Ticket auf (Studio-Freigabe im Prozess und Übergabe an eine Ollama-Session).
