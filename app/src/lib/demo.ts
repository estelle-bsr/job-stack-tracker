import { createApplication, emptyDraft, withStatus } from './applications'
import { today } from './dates'
import type { Application, ApplicationDraft, Status } from './types'

/** Days before creation used for demo applications that were never sent. */
const UNSENT_CREATED_DAYS_AGO = 2

/** Note shown on every demo application: the companies and people are invented. */
const DEMO_NOTE = 'Exemple de démonstration : entreprise fictive.'
/** Start of the id of every sample application, so that they can be removed without touching real ones. */
const DEMO_ID_PREFIX = 'demo-'

/**
 * @param application - Any application.
 * @returns True if it is a sample loaded by the demo.
 */
export const isDemo = (application: Application): boolean =>
  application.id.startsWith(DEMO_ID_PREFIX) || isEarlierSample(application)

/**
 * Samples loaded before ids were prefixed: a fictitious company and the untouched sample note.
 * @param application - Any application.
 * @returns True if it matches a sample company and still has the sample note.
 */
function isEarlierSample(application: Application): boolean {
  return application.notes === DEMO_NOTE && DEMO_SEEDS.some((seed) => seed.draft.company === application.company)
}

interface DemoSeed {
  /** Offer details; empty fields keep their default value. */
  draft: Partial<ApplicationDraft>
  /** Days since the application was sent, or null if it was not sent yet. */
  sentDaysAgo: number | null
  /** Later status changes, with the number of days since each one. */
  statusPath: [status: Status, daysAgo: number][]
  coverLetter?: string
  tailoredCv?: string
}

const SAMPLE_JOB_AD = `Atelier Nimbus conçoit des outils de planification pour les collectivités locales.
Nous recherchons un ou une développeuse front-end pour rejoindre une équipe produit de six personnes.

Missions
- Développer de nouveaux écrans en React et TypeScript
- Améliorer l'accessibilité et les performances de l'application
- Participer aux revues de code et aux choix techniques

Profil recherché
- Première expérience avec React (stage ou alternance acceptés)
- Goût pour le travail soigné et accessible

Rémunération : 38 à 42 k€ brut annuel
Télétravail : deux jours par semaine
Avantages : tickets restaurant, mutuelle prise en charge à 70 %, forfait mobilités durables`

const SAMPLE_COVER_LETTER = `Madame, Monsieur,

Votre offre de développeuse front-end m'a tout de suite parlé : concevoir des outils utiles aux collectivités, avec une attention réelle à l'accessibilité, correspond exactement à ce que je recherche.

Pendant mon alternance, j'ai développé en React et TypeScript une application de réservation utilisée chaque jour par 300 agents. J'y ai mis en place des tests automatisés et corrigé les principaux défauts d'accessibilité relevés par un audit RGAA.

Rejoindre une équipe produit de taille humaine me permettrait de continuer à progresser sur ces sujets, tout en participant aux choix techniques.

Je serais ravie d'échanger avec vous lors d'un entretien.

Je vous prie d'agréer, Madame, Monsieur, l'expression de mes salutations distinguées.

Camille Martin`

const SAMPLE_TAILORED_CV = `# Camille Martin
Développeuse front-end React · TypeScript
Lyon · camille.martin@example.com · 06 00 00 00 00

## Expérience
### Développeuse front-end (alternance) — Ville d'exemple
Sept. 2024 – août 2026
- Application de réservation en React et TypeScript utilisée par 300 agents
- Mise en conformité RGAA : navigation au clavier, contrastes, lecteurs d'écran
- Tests automatisés (Vitest) sur les règles de réservation

### Stage développeuse web — Agence d'exemple
Avr. – juin 2024
- Intégration de maquettes responsives et optimisation des performances

## Compétences
- React, TypeScript, HTML, CSS, accessibilité (RGAA)
- Vitest, Git, revues de code

## Formation
### Bachelor développement web — École d'exemple
2023 – 2026`

const DEMO_SEEDS: DemoSeed[] = [
  {
    draft: {
      company: 'Atelier Nimbus',
      position: 'Développeur·se Front-end React',
      contract: 'CDI',
      source: 'Welcome to the Jungle',
      location: 'Lyon',
      address: '20 place Bellecour, 69002 Lyon',
      salary: '38 à 42 k€ brut annuel',
      remote: 'Deux jours par semaine',
      startDate: 'Dès que possible',
      benefits: 'Tickets restaurant\nMutuelle prise en charge à 70 %\nForfait mobilités durables',
      description: SAMPLE_JOB_AD,
    },
    sentDaysAgo: 21,
    statusPath: [['interview', 12]],
    coverLetter: SAMPLE_COVER_LETTER,
    tailoredCv: SAMPLE_TAILORED_CV,
  },
  {
    draft: {
      company: 'Orbe Finance',
      position: 'Software Engineer Fullstack',
      contract: 'CDI',
      source: 'LinkedIn',
      location: 'Lyon',
      address: '100 cours Lafayette, 69003 Lyon',
      salary: '45 k€ brut annuel',
      remote: 'Un jour par semaine',
      benefits: 'Tickets restaurant\nRTT',
    },
    sentDaysAgo: 18,
    statusPath: [],
  },
  {
    draft: {
      company: 'Flux Mobilité',
      position: 'Alternance Développeur·se Web',
      contract: 'Alternance',
      source: 'Indeed',
      location: 'Villeurbanne',
      address: '5 cours Émile Zola, 69100 Villeurbanne',
      duration: '24 mois',
      startDate: 'Septembre',
    },
    sentDaysAgo: 30,
    statusPath: [['rejected', 20]],
  },
  {
    draft: {
      company: 'Céleste Santé',
      position: 'Stage Développeur·se TypeScript',
      contract: 'Stage',
      source: 'Cooptation',
      location: 'Lyon',
      address: '50 rue de la République, 69002 Lyon',
      salary: '1 200 € par mois',
      duration: '6 mois',
      startDate: 'Février',
      remote: 'Non',
      benefits: 'Tickets restaurant',
    },
    sentDaysAgo: 25,
    statusPath: [
      ['interview', 18],
      ['offer', 5],
    ],
  },
  {
    draft: {
      company: 'Granit Logiciels',
      position: 'Développeur·se Node.js',
      contract: 'CDI',
      source: 'LinkedIn',
      location: 'Écully',
      salary: '40 k€ brut annuel',
      remote: 'Trois jours par semaine',
    },
    sentDaysAgo: 14,
    statusPath: [['follow_up', 3]],
  },
  {
    draft: {
      company: 'Maison Pixel',
      position: 'Front-end Engineer',
      contract: 'CDI',
      source: 'Site entreprise',
      location: 'Lyon',
      address: '1 quai Jules Courmont, 69002 Lyon',
    },
    sentDaysAgo: 6,
    statusPath: [],
  },
  {
    draft: {
      company: 'Hélio Énergie',
      position: 'Alternance DevOps',
      contract: 'Alternance',
      source: 'France Travail',
      location: 'Vénissieux',
      duration: '12 mois',
    },
    sentDaysAgo: 40,
    statusPath: [['rejected', 25]],
  },
  {
    draft: {
      company: 'Brique & Code',
      position: 'Développeur·se Java Spring',
      contract: 'CDI',
      source: 'Indeed',
      location: 'Lyon',
      address: '10 rue Garibaldi, 69006 Lyon',
      salary: '41 k€ brut annuel',
    },
    sentDaysAgo: 12,
    statusPath: [],
  },
  {
    draft: {
      company: 'Datavert',
      position: 'Stage Data Engineer',
      contract: 'Stage',
      source: 'Welcome to the Jungle',
      location: 'Bron',
      duration: '6 mois',
    },
    sentDaysAgo: 9,
    statusPath: [['interview', 2]],
  },
  {
    draft: {
      company: 'Lumen Éducation',
      position: 'Développeur·se Ruby on Rails',
      contract: 'CDI',
      source: 'LinkedIn',
      location: 'Télétravail',
      remote: 'Télétravail complet',
    },
    sentDaysAgo: null,
    statusPath: [],
  },
  {
    draft: {
      company: 'Quartz Studio',
      position: 'Mobile Developer React Native',
      contract: 'CDI',
      source: 'Site entreprise',
      location: 'Lyon',
    },
    sentDaysAgo: null,
    statusPath: [],
  },
]

/**
 * Returns the date `days` days before now.
 * @param days - Number of days to go back.
 * @returns The past date.
 */
function daysAgo(days: number): Date {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return date
}

/**
 * Builds the sample applications loaded by `/?demo`. Companies and people are fictitious.
 * @returns Applications with realistic dates, details and status histories.
 */
export function demoApplications(): Application[] {
  return DEMO_SEEDS.map(({ draft: details, sentDaysAgo, statusPath, coverLetter = '', tailoredCv = '' }) => {
    const draft: ApplicationDraft = {
      ...emptyDraft(),
      ...details,
      notes: DEMO_NOTE,
      status: sentDaysAgo === null ? 'to_send' : 'sent',
      appliedAt: sentDaysAgo === null ? null : today(daysAgo(sentDaysAgo)),
    }
    let application = createApplication(draft, daysAgo(sentDaysAgo ?? UNSENT_CREATED_DAYS_AGO))
    for (const [status, changedDaysAgo] of statusPath)
      application = withStatus(application, status, daysAgo(changedDaysAgo))
    return { ...application, id: `${DEMO_ID_PREFIX}${application.id}`, coverLetter, tailoredCv }
  })
}
