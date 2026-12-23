import type { ApplicationDraft, OfferField } from './types'

/*
 * Finds offer details (salary, remote work, duration, start, address, benefits) in a job ad.
 * Rule: only passages copied from the text are returned, never a guessed value.
 */

/** "Label: value" separators. */
const LABEL_SEPARATOR = String.raw`\s*(?::|-|–|—)\s*`
const MAX_VALUE_LENGTH = 200
const MAX_SENTENCE_LENGTH = 180
const MAX_HEADING_LENGTH = 70
const MAX_BENEFIT_LINE_LENGTH = 220
const MAX_BENEFIT_LENGTH = 160
const MAX_BENEFITS = 15
/** A blank line ends the benefits list once it has at least this many items. */
const MIN_BENEFITS_BEFORE_BREAK = 3
/** Characters after a duration checked for "years of experience" wording. */
const DURATION_CONTEXT_LENGTH = 40
const LEADING_BULLET = /^[-•*·✓✔✅▪►]\s*/
const LEADING_MARKDOWN = /^[#*\s]+/

/**
 * Normalizes spaces, removes a leading bullet and shortens long values.
 * @param value - Text found in the ad.
 * @param maxLength - Maximum length, ellipsis included.
 * @returns The cleaned value.
 */
function clip(value: string, maxLength = MAX_VALUE_LENGTH): string {
  const cleaned = value.replace(/\s+/g, ' ').trim().replace(LEADING_BULLET, '')
  return cleaned.length > maxLength ? `${cleaned.slice(0, maxLength - 1).trimEnd()}…` : cleaned
}

/**
 * @param text - Job ad.
 * @returns Its trimmed lines.
 */
const linesOf = (text: string): string[] => text.split(/\r?\n/).map((line) => line.trim())

/**
 * @param line - One line of the ad.
 * @returns Its sentences.
 */
const sentencesOf = (line: string): string[] => line.split(/(?<=[.!?])\s+/)

/**
 * Finds a "Label: value" line (label at the start of the line).
 * @param text - Job ad.
 * @param label - Pattern of the label.
 * @returns The value, or ''.
 */
function labeledValue(text: string, label: RegExp): string {
  const pattern = new RegExp(String.raw`^(?:[-•*·]\s*)?(?:${label.source})${LABEL_SEPARATOR}(.+)$`, 'i')
  for (const line of linesOf(text)) {
    const match = pattern.exec(line)
    if (match && match[1].trim().length > 1) return clip(match[1])
  }
  return ''
}

/**
 * Finds the first short sentence matching a pattern.
 * @param text - Job ad.
 * @param pattern - What the sentence must contain.
 * @returns The sentence, or ''.
 */
function matchingSentence(text: string, pattern: RegExp): string {
  for (const line of linesOf(text)) {
    for (const sentence of sentencesOf(line)) {
      if (pattern.test(sentence) && sentence.length <= MAX_SENTENCE_LENGTH) return clip(sentence)
    }
  }
  return ''
}

const AMOUNT = String.raw`\d{1,3}(?:[\s\u00a0\u202f.]?\d{3})*(?:[.,]\d+)?`
const CURRENCY = String.raw`\s?(?:k\s?€|K\s?€|€|euros?|kE|K\b)`
const SALARY_PATTERN = new RegExp(
  String.raw`(?:${AMOUNT}(?:${CURRENCY})?\s*(?:-|–|à|et)\s*${AMOUNT}${CURRENCY}|${AMOUNT}${CURRENCY})` +
    String.raw`(?:\s*(?:bruts?|nets?))?(?:\s*(?:annuels?|mensuels?))?(?:\s*(?:\/|par)\s*(?:an|année|mois|heure|h|jour))?(?:\s*(?:bruts?|nets?))?`,
  'i',
)
const SALARY_CONTEXT = /salaire|rémunération|gratification|brut|net|k€|€\s*\/|par an|par mois|annuel|mensuel/i

/**
 * @param text - Job ad.
 * @returns The salary passage, or ''.
 */
function findSalary(text: string): string {
  const labeled = labeledValue(text, /salaire|rémunération|remuneration|gratification|package|salary/)
  if (labeled) return labeled
  for (const line of linesOf(text)) {
    if (!SALARY_CONTEXT.test(line)) continue
    const match = SALARY_PATTERN.exec(line)
    if (match && /\d{2}/.test(match[0])) return clip(match[0])
  }
  return ''
}

/**
 * @param text - Job ad.
 * @returns The remote work passage, or ''.
 */
function findRemote(text: string): string {
  return (
    labeledValue(text, /télétravail|teletravail|remote|travail à distance|mode de travail/) ||
    matchingSentence(text, /télétravail|teletravail|full remote|100 ?% remote|remote friendly|hybride/i)
  )
}

const NUMBER_WORDS = 'un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|dix-huit|vingt-quatre'
const DURATION_PATTERN = new RegExp(
  String.raw`\b(?:\d{1,2}|${NUMBER_WORDS})(?:\s*(?:à|-|–)\s*(?:\d{1,2}|${NUMBER_WORDS}))?\s*(?:mois|ans?|semaines)\b`,
  'i',
)
const CONTRACT_CONTEXT = /\b(stage|cdd|alternance|apprentissage|contrat|mission|durée|internship)\b/i
const NOT_A_CONTRACT_DURATION = /exp[ée]rience|dipl[ôo]m|bac\s*\+/i

/**
 * @param text - Job ad.
 * @returns The contract duration passage, or ''.
 */
function findDuration(text: string): string {
  const labeled = labeledValue(text, /durée(?: du contrat| du stage| de la mission| de l'alternance)?|duration/)
  if (labeled) return labeled
  for (const line of linesOf(text)) {
    for (const sentence of sentencesOf(line)) {
      if (!CONTRACT_CONTEXT.test(sentence)) continue
      const match = DURATION_PATTERN.exec(sentence)
      // "2 ans d'expérience" is not a contract duration.
      const following = match ? sentence.slice(match.index, match.index + DURATION_CONTEXT_LENGTH) : ''
      if (match && !NOT_A_CONTRACT_DURATION.test(following)) return clip(match[0])
    }
  }
  return ''
}

const START_PATTERN =
  /(?<![\p{L}])(dès que possible|asap|immédiatement|à partir (?:du|de|d')\s?[^.,;\n]{3,30}|dès (?:le |la |l')?(?:\d{1,2}(?:er)? )?(?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre|rentrée)[^.,;\n]{0,10})/iu

/**
 * @param text - Job ad.
 * @returns The start date passage, or ''.
 */
function findStartDate(text: string): string {
  const labeled = labeledValue(
    text,
    /date de début|date de démarrage|début(?: du contrat| du stage| de mission)?|démarrage|prise de poste|start date/,
  )
  if (labeled) return labeled
  const match = START_PATTERN.exec(text)
  return match ? clip(match[1]) : ''
}

const STREET_TYPE = String.raw`(?:rue|avenue|av\.|boulevard|bd|place|allée|chemin|quai|cours|impasse|route|esplanade|parvis|square|voie|passage|rond-point)`
const ADDRESS_PATTERN = new RegExp(
  String.raw`\b\d{1,4}(?:\s?(?:bis|ter))?,?\s+${STREET_TYPE}\b[^\n,;]{2,60}?,?\s+\d{5}\s+[A-ZÉÈÀÂÎÔ][\p{L}'’ -]{1,40}`,
  'iu',
)

/**
 * @param text - Job ad.
 * @returns The workplace address, or ''.
 */
function findAddress(text: string): string {
  const labeled = labeledValue(text, /adresse|lieu de travail|localisation du poste|address/)
  if (labeled && /\d|\b[A-ZÉ][a-zé]+/.test(labeled)) return labeled
  const match = ADDRESS_PATTERN.exec(text)
  return match ? clip(match[0].replace(/\s+$/, '')) : ''
}

const BENEFITS_HEADING =
  /^(?:nos |les |vos |tes )?(?:avantages|bénéfices|benefits|perks|ce que nous (?:vous |t')?(?:offrons|proposons)|ce qu['’]on (?:vous |t['’])?(?:offre|propose)|pourquoi (?:nous )?rejoindre|ce qui vous attend|les \+)/i
const OTHER_HEADING =
  /^(?:profil|missions?|vos missions|descriptif|description|qui sommes|l['’]entreprise|à propos|about|process|déroulement|processus|compétences|responsabilités|le poste|vos responsabilités|requirements|localisation|contact|postuler|informations? complémentaires|rémunération|salaire|stack|environnement technique|qualifications)\b/i
const LIST_SEPARATOR = /\s*[;,]\s*/

/**
 * @param text - Job ad.
 * @returns The benefits, one per line, or ''.
 */
function findBenefits(text: string): string {
  const inline = labeledValue(text, /avantages|benefits|perks/)
  const lines = linesOf(text)
  const headingIndex = lines.findIndex(
    (line) => line.length <= MAX_HEADING_LENGTH && BENEFITS_HEADING.test(line.replace(LEADING_MARKDOWN, '')),
  )
  if (headingIndex === -1) return inline ? inline.split(LIST_SEPARATOR).filter(Boolean).join('\n') : ''

  const items: string[] = []
  // Benefits written on the heading line: "Avantages : mutuelle, tickets resto".
  const sameLine = lines[headingIndex].split(/:\s*/).slice(1).join(': ').trim()
  if (sameLine) items.push(...sameLine.split(LIST_SEPARATOR))
  for (const line of lines.slice(headingIndex + 1)) {
    if (!line) {
      if (items.length >= MIN_BENEFITS_BEFORE_BREAK) break
      continue
    }
    if (OTHER_HEADING.test(line.replace(LEADING_MARKDOWN, '')) && line.length <= MAX_HEADING_LENGTH) break
    if (line.length > MAX_BENEFIT_LINE_LENGTH) break
    items.push(line)
    if (items.length >= MAX_BENEFITS) break
  }
  return items
    .map((item) => clip(item, MAX_BENEFIT_LENGTH))
    .filter(Boolean)
    .join('\n')
}

/**
 * Extracts every offer detail found in a job ad.
 * @param text - Job ad.
 * @returns Only the fields that were found.
 */
export function extractOfferDetails(text: string): Partial<Record<OfferField, string>> {
  if (!text.trim()) return {}
  const found: Record<OfferField, string> = {
    address: findAddress(text),
    salary: findSalary(text),
    duration: findDuration(text),
    startDate: findStartDate(text),
    remote: findRemote(text),
    benefits: findBenefits(text),
  }
  return Object.fromEntries(Object.entries(found).filter(([, value]) => value)) as Partial<Record<OfferField, string>>
}

/**
 * Fills the empty fields of a form with what the job ad says; never replaces a typed value.
 * @param draft - Form value, with the job ad in `description`.
 * @returns The completed draft and the list of fields that were filled.
 */
export function fillFromDescription(draft: ApplicationDraft): { draft: ApplicationDraft; filled: OfferField[] } {
  const found = extractOfferDetails(draft.description)
  const filled: OfferField[] = []
  const completed = { ...draft }
  for (const [field, value] of Object.entries(found) as [OfferField, string][]) {
    if (!completed[field].trim()) {
      completed[field] = value
      filled.push(field)
    }
  }
  return { draft: completed, filled }
}
