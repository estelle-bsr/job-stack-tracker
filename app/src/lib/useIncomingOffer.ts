import { useEffect } from 'react'
import { demoApplications } from './demo'
import { findDuplicate, parseIncomingOffer, type IncomingOffer } from './incoming'
import { OFFER_FIELDS, type Application, type ApplicationDraft } from './types'
import type { useApplications } from './useApplications'

type Store = ReturnType<typeof useApplications>

/** What to show once the offer is handled. */
interface IncomingCallbacks {
  onToast: (message: string) => void
  onEdit: (application: Application) => void
  onNew: (draft: ApplicationDraft) => void
}

const INCOMING_OFFER = parseIncomingOffer(window.location.search)
if (INCOMING_OFFER) window.history.replaceState(null, '', window.location.pathname + window.location.hash)
/** Module-level flag: StrictMode runs effects twice in development. */
let incomingOfferHandled = false

/** Fields of an already tracked offer that the extension may fill in when they are empty. */
const COMPLETABLE_FIELDS = ['description', ...OFFER_FIELDS.map(([field]) => field)] as const

/**
 * Fills what a tracked application lacks (job ad, address, salary…) with what the extension sent.
 * @param duplicate - Application already tracked.
 * @param draft - Offer sent by the extension.
 * @returns The completed application, or the same object when nothing was missing.
 */
function completeDuplicate(duplicate: Application, draft: ApplicationDraft): Application {
  const missingFields = COMPLETABLE_FIELDS.filter((field) => !duplicate[field].trim() && draft[field].trim())
  if (!missingFields.length) return duplicate
  return { ...duplicate, ...Object.fromEntries(missingFields.map((field) => [field, draft[field]])) }
}

/**
 * Saves the offer sent by the extension (unless already tracked), or opens it in the form.
 * @param offer - Offer read from the address.
 * @param store - Applications and their actions.
 * @param callbacks - Show a message or a form.
 */
function handleOffer(offer: IncomingOffer, store: Store, callbacks: IncomingCallbacks) {
  const { draft, save } = offer
  const duplicate = findDuplicate(store.apps, draft)
  if (duplicate) {
    const completed = completeDuplicate(duplicate, draft)
    if (completed !== duplicate) store.update(duplicate.id, completed)
    callbacks.onToast(`Cette offre est déjà dans votre tracker (${duplicate.company} — ${duplicate.position}).`)
    callbacks.onEdit(completed)
  } else if (save) {
    store.add(draft)
    callbacks.onToast(`✓ Ajoutée : ${draft.company} — ${draft.position}`)
  } else {
    callbacks.onNew(draft)
  }
}

/**
 * Handles the offer sent by the extension, once the data is loaded, and the /?demo link.
 * @param store - Applications and their actions.
 * @param callbacks - Show a message or a form.
 */
export function useIncomingOffer(store: Store, callbacks: IncomingCallbacks) {
  useEffect(() => {
    if (!store.loaded || !INCOMING_OFFER || incomingOfferHandled) return
    incomingOfferHandled = true
    handleOffer(INCOMING_OFFER, store, callbacks)
    // Runs once, when the asynchronous data load is done.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store])

  // /?demo loads sample applications when the tracker is empty (demo link).
  const { loaded, apps, importMany } = store
  useEffect(() => {
    if (loaded && new URLSearchParams(window.location.search).has('demo')) {
      window.history.replaceState(null, '', window.location.pathname)
      if (apps.length === 0) importMany(demoApplications())
    }
  }, [loaded, apps.length, importMany])
}
