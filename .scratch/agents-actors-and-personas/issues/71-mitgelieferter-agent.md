# 71: Der mitgelieferte Agent antwortet im Composer

**What to build:** Der mitgelieferte Agent als Daten im Paket der App mit Laufzeit (`tick`, Journal, Ausführer) antwortet im Composer, ohne Big-Brain aus Vorlagen und mit Big-Brain über einen Gedanken auf einem Anbieter, und liest dafür `view.show` über die Agenten-API.

**Type:** task

**Blocked by:** 69, 70, agenten-zugriff/05, agenten-zugriff/07, agenten-zugriff/14, agenten-zugriff/15

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Module `src/shared/agents/` (rein) und `src/main/agents/` mit Grenzen in fallow und ESLint; kein anderer Bereich importiert sie.
  - Prüfung: standard · `npm run quality:change` ohne neuen Befund · manual
- [ ] Ein Agent aus Projektdateien bleibt untätig, bis der Nutzer ihn auf diesem Rechner aktiviert; ein geänderter Baum fragt erneut (Z5). Der mitgelieferte Agent ist ab Werk aktiv.
  - Prüfung: critical · Test: geklonter Ordner mit Agent startet keinen Gedanken, Bestätigung des Nutzers · manual
- [ ] Ohne Big-Brain antwortet der Agent mit der Ansicht und dem Angebot, ein Big-Brain zu verbinden; kein Modellaufruf.
  - Prüfung: standard · Fall unter `fixtures/agents/` und Komponententest · manual
- [ ] Mit Big-Brain startet eine Nachricht genau einen Gedanken in der Session des Chats mit `MINIMAP_AGENT_TOKEN`; eine zweite Nachricht während des Gedankens wird vorgemerkt, nicht zugestellt.
  - Prüfung: standard · Test mit Fake-Anbieter · manual
- [ ] Journal des Agenten; Neustart der App spielt nach, ohne Gedanken oder Antworten zu wiederholen.
  - Prüfung: standard · Test mit Abbruch vor und nach dem Versand · manual
- [ ] Agenten-Verwaltung zeigt den Agenten mit Status als Wort und „Warum?“ zum letzten Beschluss.
  - Prüfung: review · Live-Prüfung in der App · manual
- [ ] Texte nur aus dem i18n-Katalog; kein erklärender Hinweistext.
  - Prüfung: standard · Lint ohne Befund · manual

## Comments
