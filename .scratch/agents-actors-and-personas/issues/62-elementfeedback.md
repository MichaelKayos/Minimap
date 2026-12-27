# 62: Elementfeedback gemeinsam zur nächsten Version entwickeln

**What to build:** Können die Beteiligten mehrere konkrete Rückmeldungen am Prototyp besprechen und die Auswirkung vor der gemeinsamen Freigabe beurteilen?

**Type:** prototype

**Status:** needs-info

[I17 und I18](../spec.md) · [Erster Flow](61-research-zum-flow.md) · [Dateiwechsel ausprobieren](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#testen)

## Abnahmekriterien

- [ ] Spielen und Kommentieren sind getrennt. Auch ein deaktivierter Button kann im Kommentarmodus per Klick oder Tastatur kommentiert werden, ohne seine Aktion auszulösen.
- [ ] Mehrere Kommentare bleiben der Ausgangsversion und dem gewählten Element zugeordnet. Der Zustand beim Kommentieren lässt sich in einer Kopie ansehen. Rückkehr und Abbruch erhalten den laufenden Test.
- [ ] Die Person kann mit dem Agenten über einzelne Kommentarnummern sprechen und einen gemeinsamen Vorschlag ändern oder verwerfen.
- [ ] Original und Vorschau sind im selben Prototyp umschaltbar. Die Freigabe erzeugt eine neue Version. Der Verlauf führt zur Ausgangsversion zurück.

## Offene Entscheidungen

- Welche Teile eines Testzustands dürfen für echte Prototypen gespeichert und einem Agenten übergeben werden? Welche Eingaben müssen lokal bleiben?
- Wie soll der Agent mit widersprüchlichem Feedback oder einem in der nächsten Version entfernten Element umgehen?
- Welche Kommentare sollen beim Ableiten einer weiteren Version offen bleiben?

## Comments

16.12.2026 · [Prüfweg im Clickdummy](../../design-studio/prototype/produktstudio-gesamt/README.md#elementfeedback-und-gemeinsame-freigabe). Die Probe hält Testzustände, Kommentare und Versionen im Tab. Sie nutzt vorbereitete Interaktionsmuster, Textregeln und lokale Änderungen an Beschriftungen, Hinweisen und Hervorhebungen. Die Erkennung beliebiger Elemente in externen HTML-Prototypen und echte Modellaufrufe sind offen.

16.12.2026 · [Impeccable-Review und Nachprüfung](../research/agent-runtime/review-studio-flow.md). Die neue Version zeigt die freigegebenen Änderungen mit Gründen und Rückweg zur Diskussion. Gelöschte Kommentare fließen nicht in neue Vorschläge ein. Offene Nachrichten bleiben als Entwurf erhalten.
