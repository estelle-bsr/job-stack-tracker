/*
 * Injected into the job ad page with chrome.scripting.executeScript.
 * The value of the file's last expression is sent back to the popup.
 *
 * Sources, from the most to the least reliable:
 *   1. "JobPosting" JSON-LD structured data (Welcome to the Jungle, Indeed, HelloWork, APEC, many career sites…)
 *   2. schema.org microdata (itemprop), e.g. France Travail
 *   3. LinkedIn and Indeed specific selectors
 *   4. generic fallback: Open Graph tags, <h1>, tab title
 * Details are only copied from the page, never guessed.
 * Everything is declared inside the function so the file can be injected again in the same tab.
 */

/**
 * Reads the job offer shown in the current page.
 * @returns {object} Offer fields, the detection methods used (`method`) and whether company and position were found (`complete`).
 */
function extractJobOffer() {
  /** Maximum length of the job ad text sent to the tracker. */
  const MAX_DESCRIPTION_LENGTH = 20000
  /** Page text read to detect the contract type when the ad has no description. */
  const MAX_PAGE_TEXT_FOR_CONTRACT = 6000
  /** A page section title longer than this is a sentence, not a heading. */
  const MAX_SECTION_TITLE_LENGTH = 60
  const MIN_SECTION_LENGTH = 15
  const MAX_SECTION_LENGTH = 4000
  /** Length of the excerpt used to check whether a section is already in the ad text. */
  const DUPLICATE_EXCERPT_LENGTH = 80
  const MIN_DUPLICATE_EXCERPT_LENGTH = 10
  /** Number of locations kept when the ad lists several. */
  const MAX_LOCATIONS = 2

  /** Contract types, by keywords; the earliest match in the text wins. */
  const CONTRACT_KEYWORDS = [
    ['Alternance', /\b(alternance|alternant|apprenti(e|ssage)?|contrat de professionnalisation|work[- ]study)\b/i],
    ['Stage', /\b(stage|stagiaire|internship|intern)\b/i],
    ['Freelance', /\b(freelance|ind[ée]pendant|portage salarial)\b/i],
    ['CDD', /\b(cdd|contrat [àa] dur[ée]e d[ée]termin[ée]e|fixed[- ]term)\b/i],
    ['CDI', /\b(cdi|contrat [àa] dur[ée]e ind[ée]termin[ée]e|permanent)\b/i],
  ]

  /** Job boards recognised by their domain name. */
  const JOB_BOARDS = [
    ['linkedin.com', 'LinkedIn'],
    ['welcometothejungle.com', 'Welcome to the Jungle'],
    ['indeed.', 'Indeed'],
    ['francetravail.fr', 'France Travail'],
    ['pole-emploi.fr', 'France Travail'],
    ['hellowork.com', 'HelloWork'],
    ['apec.fr', 'APEC'],
    ['jobteaser.com', 'JobTeaser'],
    ['glassdoor.', 'Glassdoor'],
    ['monster.', 'Monster'],
    ['malt.fr', 'Malt'],
  ]
  const DEFAULT_SOURCE = 'Site entreprise'

  /** schema.org salary units, in French. */
  const SALARY_UNITS = { HOUR: 'heure', DAY: 'jour', WEEK: 'semaine', MONTH: 'mois', YEAR: 'an' }

  /** Headings of page sections worth adding to the ad text (benefits, pay, profile, practical details…). */
  const USEFUL_SECTION_TITLE =
    /avantages|bénéfices|benefits|perks|rémunération|salaire|gratification|profil recherché|qualifications|informations? (complémentaires|pratiques)|détails de l['’]emploi|conditions|télétravail|localisation|lieu de travail|adresse|ce que nous (vous )?(offrons|proposons)|pourquoi nous rejoindre|déroulement|process|durée|date de début/i

  /**
   * @param {unknown} value - Any value.
   * @returns {string} The value with spaces collapsed, or '' if it is not text.
   */
  const cleanText = (value) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '')

  /**
   * @param {string | string[]} selectors - CSS selectors, tried in order.
   * @returns {string} Text (or `content` attribute) of the first matching non-empty element.
   */
  const firstText = (selectors) => {
    for (const selector of [].concat(selectors)) {
      const element = document.querySelector(selector)
      const text = cleanText(element && (element.getAttribute('content') || element.textContent))
      if (text) return text
    }
    return ''
  }

  /**
   * @param {string | string[]} selectors - CSS selectors, tried in order.
   * @returns {string} Text of the first matching block, line breaks kept (used for the ad text).
   */
  const firstBlock = (selectors) => {
    for (const selector of [].concat(selectors)) {
      const element = document.querySelector(selector)
      const text = element && element.innerText.replace(/\n\s*\n+/g, '\n\n').trim()
      if (text) return text
    }
    return ''
  }

  /**
   * Converts HTML from structured data to plain text, keeping paragraphs and list items on their own lines.
   * DOMParser builds an inert document: no script runs and no image loads.
   * @param {string} html - HTML fragment.
   * @returns {string} Plain text.
   */
  const htmlToText = (html) => {
    const withBreaks = html.replace(/<(br|\/p|\/li|\/h\d|\/div)\s*\/?>/gi, '$&\n')
    return new DOMParser().parseFromString(withBreaks, 'text/html').body.textContent || ''
  }

  const host = location.hostname.replace(/^www\./, '')
  const result = {
    company: '',
    position: '',
    location: '',
    contract: '',
    source: '',
    url: '',
    notes: '',
    description: '',
    method: [],
    address: '',
    salary: '',
    duration: '',
    startDate: '',
    remote: '',
    benefits: '',
  }
  /** Structured details appended to the end of the ad text. */
  const extraSections = []
  let employmentType = ''
  let description = ''

  // ---------- 1. JSON-LD ----------
  const structuredNodes = []
  /**
   * Collects every object of a JSON-LD tree (including `@graph` lists).
   * @param {unknown} node - JSON-LD value.
   */
  const collectNodes = (node) => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) return node.forEach(collectNodes)
    structuredNodes.push(node)
    if (node['@graph']) collectNodes(node['@graph'])
  }
  document.querySelectorAll('script[type="application/ld+json"]').forEach((script) => {
    try {
      collectNodes(JSON.parse(script.textContent))
    } catch {
      // Invalid JSON on the page: ignored.
    }
  })
  const job = structuredNodes.find((node) => [].concat(node['@type']).includes('JobPosting'))
  if (job) {
    result.method.push('JSON-LD')
    result.position = cleanText(job.title)
    const organization = [].concat(job.hiringOrganization)[0]
    result.company = cleanText(typeof organization === 'string' ? organization : organization && organization.name)

    const addresses = [].concat(job.jobLocation || []).map((place) => place && place.address).filter(Boolean)
    const cities = addresses
      .map((address) => cleanText(typeof address === 'string' ? address : address.addressLocality || address.addressRegion))
      .filter(Boolean)
    result.location = [...new Set(cities)].slice(0, MAX_LOCATIONS).join(', ')
    // Full address only when the site gives the street (otherwise the city is enough).
    const firstAddress = addresses[0]
    if (firstAddress && typeof firstAddress === 'object' && cleanText(firstAddress.streetAddress)) {
      const postalCity = [cleanText(firstAddress.postalCode), cleanText(firstAddress.addressLocality)].filter(Boolean).join(' ')
      result.address = [cleanText(firstAddress.streetAddress), postalCity].filter(Boolean).join(', ')
    } else if (typeof firstAddress === 'string' && /\d/.test(firstAddress)) {
      result.address = cleanText(firstAddress)
    }
    if (/TELECOMMUTE/i.test(job.jobLocationType || '')) {
      result.location = result.location ? `${result.location} (télétravail)` : 'Télétravail'
      result.remote = 'Télétravail complet (indiqué par le site)'
    }

    const benefitsHtml = [].concat(job.jobBenefits || []).map(String).join('\n')
    if (benefitsHtml) {
      result.benefits = htmlToText(benefitsHtml).split(/\n|•|;/).map(cleanText).filter(Boolean).join('\n')
    }
    if (job.jobStartDate) result.startDate = cleanText(String(job.jobStartDate)).replace(/^(\d{4})-(\d{2})-(\d{2}).*/, '$3/$2/$1')

    const requirements = [
      ['Expérience demandée', job.experienceRequirements],
      ['Formation demandée', job.educationRequirements],
      ['Horaires', job.workHours],
      ['Compétences', job.skills],
      ['Candidatures jusqu’au', job.validThrough && String(job.validThrough).slice(0, 10)],
    ]
    for (const [label, rawValue] of requirements) {
      const value =
        typeof rawValue === 'object' && rawValue
          ? rawValue.description ||
            rawValue.credentialCategory ||
            (rawValue.monthsOfExperience && `${rawValue.monthsOfExperience} mois`) ||
            ''
          : rawValue
      const text = cleanText(String(value || ''))
      if (text) extraSections.push(`${label} : ${text}`)
    }

    employmentType = [].concat(job.employmentType || []).join(' ')
    description = htmlToText(String(job.description || ''))
      .replace(/[ \t]+/g, ' ')
      .replace(/\n\s*\n+/g, '\n\n')
      .trim()

    const salary = job.baseSalary && job.baseSalary.value
    if (salary) {
      const amount =
        typeof salary === 'object'
          ? salary.minValue && salary.maxValue
            ? `${salary.minValue}–${salary.maxValue}`
            : salary.value || salary.minValue
          : salary
      const unit = salary.unitText ? `/ ${SALARY_UNITS[String(salary.unitText).toUpperCase()] || String(salary.unitText).toLowerCase()}` : ''
      if (amount) result.salary = `${amount} ${job.baseSalary.currency || ''} ${unit}`.replace(/\s+/g, ' ').trim()
    }
  }

  // ---------- 2. schema.org microdata ----------
  /**
   * Fills an empty field from the page and records the method used.
   * @param {string} field - Result field.
   * @param {string | string[]} selectors - CSS selectors, tried in order.
   * @param {string} method - Method label shown in the popup.
   */
  const fillField = (field, selectors, method) => {
    if (result[field]) return
    const value = firstText(selectors)
    if (!value) return
    result[field] = value
    if (!result.method.includes(method)) result.method.push(method)
  }
  fillField('position', '[itemtype*="JobPosting"] [itemprop="title"]', 'microdonnées')
  fillField('company', ['[itemprop="hiringOrganization"] [itemprop="name"]', '[itemprop="hiringOrganization"]'], 'microdonnées')
  fillField('location', '[itemprop="jobLocation"] [itemprop="addressLocality"]', 'microdonnées')

  // ---------- 3. Site-specific selectors ----------
  if (host.endsWith('linkedin.com')) {
    fillField(
      'position',
      ['.job-details-jobs-unified-top-card__job-title h1', '.jobs-unified-top-card__job-title', '.top-card-layout__title', 'h1'],
      'LinkedIn',
    )
    fillField(
      'company',
      [
        '.job-details-jobs-unified-top-card__company-name a',
        '.job-details-jobs-unified-top-card__company-name',
        '.jobs-unified-top-card__company-name',
        '.topcard__org-name-link',
      ],
      'LinkedIn',
    )
    fillField(
      'location',
      [
        '.job-details-jobs-unified-top-card__primary-description-container .tvm__text',
        '.job-details-jobs-unified-top-card__bullet',
        '.topcard__flavor--bullet',
      ],
      'LinkedIn',
    )
    description = description || firstBlock(['#job-details', '.jobs-description__content', '.description__text'])
  }
  if (host.includes('indeed.')) {
    fillField(
      'position',
      ['[data-testid="jobsearch-JobInfoHeader-title"]', 'h1.jobsearch-JobInfoHeader-title', 'h2.jobsearch-JobInfoHeader-title'],
      'Indeed',
    )
    fillField('company', ['[data-testid="inlineHeader-companyName"]', '[data-company-name="true"]'], 'Indeed')
    fillField('location', ['[data-testid="inlineHeader-companyLocation"]', '[data-testid="job-location"]'], 'Indeed')
    description = description || firstBlock('#jobDescriptionText')
  }

  // ---------- 4. Generic fallback ----------
  const openGraphTitle = firstText('meta[property="og:title"]')
  const titleParts = cleanText(openGraphTitle || document.title).split(/\s+[|–—-]\s+/)
  if (!result.position) {
    result.position = firstText('h1') || titleParts[0] || ''
    if (result.position) result.method.push('titre de la page')
  }
  if (!result.company) {
    const siteName = firstText('meta[property="og:site_name"]')
    result.company = (titleParts.length > 1 && titleParts[1] !== siteName ? titleParts[1] : '') || siteName
  }
  result.location = result.location.replace(/\s*·.*$/, '')

  // ---------- Contract type ----------
  /**
   * @param {string} text - Any text.
   * @returns {string} Contract type mentioned first in the text, or ''.
   */
  const contractInText = (text) => {
    let earliest = null
    for (const [label, pattern] of CONTRACT_KEYWORDS) {
      const match = pattern.exec(text)
      if (match && (!earliest || match.index < earliest.index)) earliest = { label, index: match.index }
    }
    return earliest ? earliest.label : ''
  }
  /**
   * @param {string} type - schema.org employmentType values.
   * @returns {string} Matching contract type, or ''.
   */
  const contractFromEmploymentType = (type) => {
    if (/INTERN/i.test(type)) return 'Stage'
    if (/CONTRACTOR/i.test(type)) return 'Freelance'
    if (/TEMPORARY/i.test(type)) return 'CDD'
    if (/FULL_TIME|PERMANENT/i.test(type)) return 'CDI'
    return ''
  }
  const pageText = description || cleanText((document.querySelector('main') || document.body).innerText).slice(0, MAX_PAGE_TEXT_FOR_CONTRACT)
  result.contract = contractInText(result.position) || contractFromEmploymentType(employmentType) || contractInText(pageText)

  // ---------- Source ----------
  const board = JOB_BOARDS.find(([domain]) => host.includes(domain))
  result.source = board ? board[1] : DEFAULT_SOURCE

  // ---------- Clean link (direct link to the offer) ----------
  const pageUrl = new URL(location.href)
  const canonicalUrl = document.querySelector('link[rel="canonical"]')?.href
  if (host.endsWith('linkedin.com')) {
    const jobId = pageUrl.searchParams.get('currentJobId') || (pageUrl.pathname.match(/\/jobs\/view\/(\d+)/) || [])[1]
    result.url = jobId ? `https://www.linkedin.com/jobs/view/${jobId}/` : pageUrl.href
  } else if (host.includes('indeed.')) {
    const jobKey = pageUrl.searchParams.get('jk') || pageUrl.searchParams.get('vjk')
    result.url = jobKey ? `${pageUrl.origin}/viewjob?jk=${encodeURIComponent(jobKey)}` : pageUrl.href
  } else {
    result.url = canonicalUrl && /^https?:/.test(canonicalUrl) ? canonicalUrl : pageUrl.href.replace(/#.*$/, '')
  }

  // ---------- Full ad text ----------
  description =
    description || firstBlock(['[itemprop="description"]', '[data-testid="job-section-description"]', '#jobDescriptionText', 'article', 'main'])

  // Sections shown apart on the page (benefits, pay, profile…) are often missing from structured data:
  // they are appended when not already in the ad text.
  /**
   * @param {string} text - Any text.
   * @returns {string} Lowercase text on one line, for comparisons.
   */
  const normalize = (text) => text.replace(/\s+/g, ' ').toLowerCase()
  const knownText = normalize(description)
  const seenSections = new Set()
  const scope = document.querySelector('main') || document.body
  for (const heading of scope.querySelectorAll('h2, h3, h4, [role="heading"], dt, strong')) {
    const title = cleanText(heading.textContent)
    if (!title || title.length > MAX_SECTION_TITLE_LENGTH || !USEFUL_SECTION_TITLE.test(title)) continue
    const section = heading.closest('section, [data-testid], li, dl') || heading.parentElement
    if (!section || section === scope || section === document.body) continue
    const sectionText = section.innerText.replace(/\n\s*\n+/g, '\n').trim()
    if (sectionText.length < MIN_SECTION_LENGTH || sectionText.length > MAX_SECTION_LENGTH || seenSections.has(sectionText)) continue
    const excerpt = normalize(sectionText.replace(title, '')).slice(0, DUPLICATE_EXCERPT_LENGTH)
    if (excerpt.length > MIN_DUPLICATE_EXCERPT_LENGTH && knownText.includes(excerpt)) continue
    seenSections.add(sectionText)
    extraSections.push(sectionText)
  }
  if (extraSections.length) description = `${description}\n\n${extraSections.join('\n\n')}`.trim()
  result.description = description.slice(0, MAX_DESCRIPTION_LENGTH)

  result.complete = Boolean(result.company && result.position)
  return result
}

extractJobOffer()
