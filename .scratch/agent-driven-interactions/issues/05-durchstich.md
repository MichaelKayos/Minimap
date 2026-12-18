# 05: Rückweg mit echtem Claude nachweisen

**What to build:** Prüfe nach dem automatisierten Durchstich mit einem echten Claude-Konto im isolierten Testprofil die Zustellung an den richtigen Lauf. Dokumentiere Version und Ergebnis ohne Nutzdaten.

**Type:** task

**Blocked by:** 40

**Status:** needs-triage

Plan: [Q77, Q81](../specs/entscheidungen.md) · [Auftrag 05](../specs/uebergabe.md#auftrag-05) · [Providerprüfung](../specs/native-sessions.md) · [Abnahme](../specs/umsetzung.md#gemeinsame-abnahme)

## Abnahmekriterien

- [ ] In einer isolierten Testumgebung zeigt ein echter Claude-Aufruf eine Custom-Seite. Variante B erreicht den Agenten und beeinflusst den protokollierten nächsten Schritt.
- [ ] Die beiden in Ticket 40 automatisierten Testfälle werden am echten Provider gegengeprüft. Ergebnis und Abweichungen sind protokolliert.
- [ ] Provider-Version, Warteverhalten, Wiederverbindung und Grenzen sind ohne vertrauliche Inhalte dokumentiert. Keine laufende Nutzersession wird berührt.
- [ ] Die native Kurzfrage und die Custom-Seite werden getrennt geprüft. Bei fehlender Unterstützung bleibt das Werkzeug deaktiviert und die Einschränkung wird dokumentiert.

## Comments
