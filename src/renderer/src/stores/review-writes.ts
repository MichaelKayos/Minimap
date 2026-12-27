import { defineStore } from 'pinia'
import { api } from '../app/api'

/** Schreibzugriffe der Prüfseite. Die jeweilige Ansicht behält Auswahl, Versionsprüfung und Fehleranzeige. */
export const useReviewWritesStore = defineStore('review-writes', () => {
  function chooseExtra(input: Parameters<typeof api.workflow.chooseExtra>[0]) {
    return api.workflow.chooseExtra(input)
  }
  function saveFileReview(input: Parameters<typeof api.git.saveFileReview>[0]) {
    return api.git.saveFileReview(input)
  }
  function saveRunbook(input: Parameters<typeof api.workflow.saveRunbook>[0]) {
    return api.workflow.saveRunbook(input)
  }
  function changeReviewNotes(input: Parameters<typeof api.workflow.changeReviewNotes>[0]) {
    return api.workflow.changeReviewNotes(input)
  }
  function changePointEvidence(input: Parameters<typeof api.workflow.changePointEvidence>[0]) {
    return api.workflow.changePointEvidence(input)
  }
  function reportBug(input: Parameters<typeof api.workflow.reportBug>[0]) {
    return api.workflow.reportBug(input)
  }
  return { changePointEvidence, reportBug, chooseExtra, saveFileReview, saveRunbook, changeReviewNotes }
})
