# 58: Agent-Editor und Entscheidungsweg prüfen

**What to build:** Können die Beteiligten die Aktion eines Agents vorhersagen, durch eine gezielte Änderung beeinflussen und die Entscheidung im Test nachvollziehen?

**Type:** prototype

**Status:** needs-info

[G11–G16](../spec.md) · [Agent-Editor](../specs/zusammenarbeit.md#agent-editor) · [Verhaltensvergleich](49-verhaltenssteuerung.md)

## Abnahmekriterien

- [ ] Die Person erreicht alle fünf Bereiche, wechselt mit offenen Änderungen das Profil und kann ihren Entwurf speichern oder verwerfen.
- [ ] Fachkompetenz, Skill und Werkzeug sind getrennt konfigurierbar. Eine Berechtigung entsteht durch keine dieser Einstellungen.
- [ ] Bei unveränderter Testszene lässt sich eine andere Aktion allein durch Verschieben zweier Ziele auslösen. Erledigung und Erfolgskriterium bleiben dem richtigen Ziel zugeordnet.
- [ ] Äste lassen sich verschieben. Neue Bedingungen und Aktionen sind editierbar. Der Test zeigt pro Schritt die geprüfte Bedingung, die Entscheidung und beim Ergebnis das maßgebliche Ziel.
- [ ] Automatisch gelernte und eigene Erinnerungen lassen sich einsehen, bearbeiten und entfernen. Ein zweites Projekt und ein Profil aus Vorlage übernehmen keine dieser Einträge.
- [ ] Favoriten stehen einmal am Anfang der Direktchat-Liste, zählen zum Gesamtbestand und werden mit ihr eingeklappt. Der Interview-Standard bleibt unabhängig.
- [ ] Vor der App-Umsetzung sind das Verhalten bei konkurrierenden Profiländerungen, die genauen Lerngrenzen und die Freigabe einer neuen Profilversion entschieden.
- [ ] Neue Äste stehen vor „Immer“. Verschieben dahinter warnt und bietet eine Korrektur an. Die gewählte Reihenfolge bleibt bis zur Korrektur bestehen.
- [ ] Aktion, Ziel und Erfolgskriterium stehen über den aufklappbaren Alternativen. Ausschlussgründe und ungeprüfte Aktionen lassen sich unterscheiden.

## Comments

16.12.2026 · [Profil bearbeiten](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#actors) · [Behavior Tree prüfen](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#actors&tab=4). Die Browserprobe umfasst Prioritätswechsel, fehlendes Werkzeug, Schrittmodus, Umordnen, Speichern, Projektwechsel und Löschen. Menschliche Beurteilung und reale Laufzeit stehen aus.

16.12.2026 · [Review und Nachprüfung](../research/agent-runtime/review-behavior-tree.md) dokumentieren G15 und G16 im Clickdummy. Die offenen Fragen zur App bleiben bestehen.
