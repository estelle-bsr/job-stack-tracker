/*
 * Extension popup: reads the offer of the current tab, lets the user check it,
 * then opens the tracker with the offer in the URL (nothing is sent anywhere else).
 */

const DEFAULT_TRACKER_URL = 'https://estelle-bsr.github.io/job-stack-tracker/'
/** Details found in the ad, with the French label shown in the popup. */
const DETAIL_LABELS = {
  address: 'adresse',
  salary: 'salaire',
  duration: 'durée',
  startDate: 'début',
  remote: 'télétravail',
  benefits: 'avantages',
}
const EDITABLE_FIELDS = ['company', 'position', 'location', 'source', 'url', 'notes']

const form = document.getElementById('form')
const detectionMessage = document.getElementById('detect')
const trackerInput = document.getElementById('tracker')

/** Tab the popup was opened on. */
let currentTab = null
/** Full ad text read from the page (not shown in the popup). */
let jobDescription = ''
/** Details read from the page: address, salary… */
let offerDetails = {}

/**
 * Shows a status line under the popup title.
 * @param {string} message - Text to show.
 * @param {'' | 'ok' | 'warn'} kind - Color of the message.
 */
function showDetection(message, kind = '') {
  detectionMessage.textContent = message
  detectionMessage.className = `detect ${kind}`
}

/**
 * Reads the tracker address typed in the settings.
 * Only http(s) addresses are accepted, so the popup never opens another kind of link.
 * @returns {URL | null} The address, or null if it is invalid.
 */
function trackerUrl() {
  try {
    const url = new URL(trackerInput.value.trim() || DEFAULT_TRACKER_URL)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null
  } catch {
    return null
  }
}

/**
 * Fills the form with the offer read from the page.
 * @param {object} offer - Result of extract.js.
 */
function fillForm(offer) {
  for (const field of EDITABLE_FIELDS) {
    if (offer[field]) form.elements[field].value = offer[field]
  }
  if (offer.contract) form.elements.contract.value = offer.contract
  jobDescription = offer.description || ''
  offerDetails = Object.fromEntries(
    Object.keys(DETAIL_LABELS)
      .filter((field) => offer[field])
      .map((field) => [field, offer[field]]),
  )
}

/**
 * Loads the settings, then reads the offer of the current tab.
 */
async function initialize() {
  const settings = await chrome.storage.sync.get({ trackerUrl: DEFAULT_TRACKER_URL, status: 'to_send', review: false })
  trackerInput.value = settings.trackerUrl
  form.elements.status.value = settings.status
  form.elements.review.checked = settings.review

  ;[currentTab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!currentTab || !/^https?:/.test(currentTab.url || '')) {
    showDetection('Ouvrez une page d’offre pour la pré-remplir.', 'warn')
    return
  }
  form.elements.url.value = currentTab.url

  try {
    const [{ result: offer }] = await chrome.scripting.executeScript({ target: { tabId: currentTab.id }, files: ['extract.js'] })
    fillForm(offer)
    const foundDetails = Object.keys(offerDetails).map((field) => DETAIL_LABELS[field])
    const summary =
      (jobDescription ? ` · annonce : ${jobDescription.length.toLocaleString('fr-FR')} caractères` : '') +
      (foundDetails.length ? ` · ${foundDetails.join(', ')}` : '')
    if (offer.complete) showDetection(`✓ Offre détectée (${offer.method.join(', ') || 'page'})${summary}`, 'ok')
    else showDetection('Détection partielle : complétez les champs manquants.', 'warn')
  } catch (error) {
    // Protected pages (Chrome Web Store, chrome://, PDF files…) cannot be read: manual entry.
    form.elements.position.value ||= currentTab.title || ''
    showDetection('Cette page ne peut pas être lue : saisie manuelle.', 'warn')
    console.warn(error)
  }
  ;(form.elements.company.value ? form.elements.position : form.elements.company).focus()
}

/**
 * Saves the tracker address when it is valid.
 */
function saveTrackerUrl() {
  const url = trackerUrl()
  if (!url) {
    showDetection('Adresse du tracker invalide : elle doit commencer par http:// ou https://.', 'warn')
    return
  }
  chrome.storage.sync.set({ trackerUrl: url.href })
}

/**
 * Opens the tracker in a new tab with the offer in the URL, then closes the popup.
 * @param {SubmitEvent} event - Form submission.
 */
async function sendToTracker(event) {
  event.preventDefault()
  const fields = form.elements
  const review = fields.review.checked
  await chrome.storage.sync.set({ status: fields.status.value, review })

  const target = trackerUrl()
  if (!target) {
    showDetection('Adresse du tracker invalide (voir Réglages).', 'warn')
    return
  }
  const parameters = {
    add: '1',
    save: review ? '0' : '1',
    company: fields.company.value,
    position: fields.position.value,
    contract: fields.contract.value,
    status: fields.status.value,
    location: fields.location.value,
    source: fields.source.value,
    url: fields.url.value,
    notes: fields.notes.value,
    description: jobDescription,
    ...offerDetails,
  }
  for (const [name, value] of Object.entries(parameters)) {
    if (value.trim()) target.searchParams.set(name, value.trim())
  }

  await chrome.tabs.create({ url: target.href, index: currentTab ? currentTab.index + 1 : undefined })
  window.close()
}

trackerInput.addEventListener('change', saveTrackerUrl)
form.addEventListener('submit', sendToTracker)
initialize()
