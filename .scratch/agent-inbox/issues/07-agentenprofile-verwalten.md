# 07: Agentenprofile anlegen und bearbeiten

**What to build:** Dialog „Agenten“ mit Liste und Profil: Name, ID, Beschreibung, Rollenprompt, Modell, Aufwand, Vorlage, Aktivierung, Rechte und „Darf schreiben an“; gespeichert als `.minimap/agents/<id>.md`.

**Type:** task

**Blocked by:** 04, 05

**Status:** needs-triage

Plan: [spec.md](../spec.md), §4.5, Q8, Q9, Q15, Q18, MI-02. Clickdummy: [`prototype/agent-inbox/`](../prototype/agent-inbox/README.md)

## Abnahmekriterien

- [ ] Liste mit Aktivierung (*bei Adressierung*, *manuell*, *deaktiviert*) und Rechten (*nur lesen*, *bearbeiten*, *eigene Einstellungen*); „Agent anlegen“ und „Bearbeiten“.
- [ ] Speichern schreibt das Profil atomar; die ID bleibt stabil; zwei Profile überstehen einen Neustart (MI-02).
- [ ] Ungültige Profile stehen mit Grund in der Liste und lassen sich nicht aktivieren (MI-02).
- [ ] „Darf schreiben an“ ist die einzige Quelle für `allowed_targets`; Nachrichten können sie nicht erweitern (Q18, D10).
- [ ] Keine Anmeldedaten oder Geheimnisse im Profil (§9.1).
- [ ] Unit-Tests für Profil-Schema und Writer; e2e: zwei Profile anlegen, Neustart, eines bearbeiten.

## Comments
