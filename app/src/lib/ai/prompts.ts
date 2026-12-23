/*
 * Prompts of the AI assistant (tailored cover letter and CV), shared by every engine.
 * Deliberate order: rules → CV → template letter → job ad → task. The beginning is identical
 * for the letter and the CV of one offer, so engines with prompt caching can reuse it.
 */

export type DocKind = 'letter' | 'cv'
/** What the AI is asked for: one of the documents, or both at once. */
export type GenTarget = DocKind | 'both'

export interface AiOptions {
  tone: 'formel' | 'dynamique' | 'sobre'
  language: 'fr' | 'en'
  instructions: string
}

interface AiJob {
  company: string
  position: string
  location?: string
  contract?: string
  description: string
}

export interface PromptInput {
  kind: GenTarget
  cv: string
  template: string
  job: AiJob
  options: AiOptions
}

export interface ChatMessage {
  role: 'system' | 'user'
  content: string
}

export const SYSTEM_PROMPT = `Vous êtes un conseiller en recrutement. Vous aidez un·e candidat·e à adapter sa candidature à une offre d'emploi précise, à partir des documents qu'il/elle fournit (CV et/ou lettre de motivation modèle) et de l'annonce.

Règle la plus importante : n'invente rien. Vous n'ajoutez aucune expérience, entreprise, date, diplôme, compétence, outil ou chiffre qui ne figure pas dans les documents fournis. Si l'annonce demande quelque chose que le profil n'a pas, vous ne le revendiquez pas et vous le signalez dans les notes. Un document qui revendique une compétence inexistante met le/la candidat·e en difficulté en entretien.

Vous répondez uniquement dans le format demandé, sans phrase d'introduction ni de conclusion.`

const LETTER_FROM_TEMPLATE = `- Partez de la lettre modèle : gardez sa voix, son niveau de langue et sa structure. C'est une adaptation, pas une réécriture libre.`
const LETTER_FROM_SCRATCH = `- Le/la candidat·e n'a pas de lettre modèle : rédigez une lettre complète, simple et naturelle, structurée ainsi : accroche liée au poste, ce que le/la candidat·e apporte, pourquoi cette entreprise, demande d'entretien et formule de politesse. Évitez les formules toutes faites.`

/**
 * @param hasTemplate - True when the user provided a template letter.
 * @returns The writing rules of the cover letter.
 */
const letterRules = (hasTemplate: boolean): string => `${hasTemplate ? LETTER_FROM_TEMPLATE : LETTER_FROM_SCRATCH}
- Choisissez les 2 ou 3 expériences, projets ou compétences du CV les plus utiles pour ce poste et expliquez concrètement en quoi ils répondent à l'annonce. Reprenez le vocabulaire de l'annonce quand le CV le justifie.
- Donnez une raison précise de vouloir ce poste dans cette entreprise, sans flatterie générique.
- Quand une information manque (nom du recruteur, date de disponibilité…), laissez un champ entre crochets, par exemple [Nom du recruteur].
- Une page maximum : 250 à 400 mots.`

const LETTER_FORMAT = `<lettre>
(la lettre complète, en texte brut)
</lettre>`

const CV_RULES = `- Gardez exactement les mêmes postes, entreprises, dates, diplômes et coordonnées que le CV d'origine.
- Vous pouvez : réordonner les sections et les compétences, mettre en avant ce qui sert l'offre, raccourcir ce qui ne sert pas, reformuler les descriptions avec le vocabulaire de l'annonce quand c'est vrai, et écrire un court profil ciblé.
- N'ajoutez aucune compétence, aucun outil, aucune réalisation ni aucun chiffre absent du CV d'origine.
- Le CV doit tenir sur UNE SEULE page A4 (environ 400 à 550 mots au total) : 2 à 4 puces par poste, une ligne par puce si possible ; plutôt que de dépasser, réduisez à une seule ligne (intitulé, entreprise, dates) les expériences anciennes ou sans lien avec l'offre.
- N'incluez une section que si le CV d'origine contient les informations correspondantes.`

const CV_FORMAT = `<cv>
# Prénom Nom
Titre du poste visé
Email · Téléphone · Ville · LinkedIn (seulement ce qui figure dans le CV d'origine)

## Profil
(2 ou 3 phrases ciblées sur l'offre)

## Compétences
- Catégorie : élément, élément, élément

## Expériences
### Intitulé du poste — Entreprise
Dates · Lieu
- réalisation ou mission

## Formation
### Diplôme — École
Dates

## Langues
- langue : niveau
</cv>`

/**
 * @param content - What the notes should list besides the missing requirements.
 * @returns The expected format of the notes block.
 */
const notesFormat = (content: string): string => `<notes>
- (2 à 5 puces : ${content}, les exigences de l'annonce absentes du profil)
</notes>`

/**
 * Writes the task part of the prompt.
 * @param target - Requested document(s).
 * @param hasTemplate - True when the user provided a template letter.
 * @returns Rules and exact answer format.
 */
function task(target: GenTarget, hasTemplate: boolean): string {
  if (target === 'letter') {
    return `TÂCHE : écrivez la lettre de motivation adaptée à cette offre.
${letterRules(hasTemplate)}

Format de réponse, exactement :
${LETTER_FORMAT}
${notesFormat('ce que vous avez adapté, les champs entre crochets à compléter')}`
  }
  if (target === 'cv') {
    return `TÂCHE : réécrivez le CV pour qu'il corresponde au mieux à cette offre.
${CV_RULES}

Format de réponse, exactement (le CV en Markdown simple) :
${CV_FORMAT}
${notesFormat('ce que vous avez mis en avant')}`
  }
  return `TÂCHE : préparez deux documents adaptés à cette offre : (1) la lettre de motivation, (2) le CV.

Pour la lettre :
${letterRules(hasTemplate)}

Pour le CV :
${CV_RULES}

Format de réponse, exactement (la lettre en texte brut, puis le CV en Markdown simple) :
${LETTER_FORMAT}
${CV_FORMAT}
${notesFormat('ce que vous avez adapté dans la lettre et mis en avant dans le CV, les champs entre crochets à compléter')}`
}

const TONES = {
  formel: 'Ton formel et soigné.',
  dynamique: 'Ton dynamique et direct, phrases courtes, tout en restant professionnel.',
  sobre: 'Ton sobre et factuel, sans effets de style.',
} as const

/**
 * Lists what is still missing before generating.
 * @param input - Documents and offer.
 * @returns French labels of the missing items (empty when ready).
 */
export function missingInputs(input: Omit<PromptInput, 'options'>): string[] {
  const missing: string[] = []
  if (!input.cv.trim()) missing.push('votre CV')
  if (!input.job.description.trim()) missing.push("le texte de l'annonce")
  return missing
}

/**
 * Builds the messages sent to the model.
 * @param input - Documents, offer and options.
 * @param today - Today's date, already formatted for display.
 * @returns A system message and a user message.
 */
export function buildMessages(input: PromptInput, today: string): ChatMessage[] {
  const { job, options } = input
  const header = [
    job.company && `Entreprise : ${job.company}`,
    job.position && `Poste : ${job.position}`,
    job.location && `Lieu : ${job.location}`,
    job.contract && `Contrat : ${job.contract}`,
  ].filter(Boolean)
  const offerText = [...header, '', job.description.trim()].join('\n')

  const sharedContext = [
    input.cv.trim() ? `<cv>\n${input.cv.trim()}\n</cv>` : '',
    input.template.trim() ? `<lettre_modele>\n${input.template.trim()}\n</lettre_modele>` : '',
    `<offre>\n${offerText}\n</offre>`,
  ]
    .filter(Boolean)
    .join('\n\n')

  const preferences = [
    `Date du jour : ${today}.`,
    input.kind !== 'cv' ? `Ton de la lettre : ${TONES[options.tone]}` : '',
    options.language === 'en' ? 'Rédigez en anglais.' : 'Rédigez en français.',
    options.instructions.trim() ? `Consignes du/de la candidat·e : ${options.instructions.trim()}` : '',
  ]
    .filter(Boolean)
    .join('\n')

  return [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: `${sharedContext}\n\n${task(input.kind, !!input.template.trim())}\n\n${preferences}` },
  ]
}

/**
 * Merges the messages into one text to paste in a chat website (which has no system message).
 * The answer is requested inside a code block, whose "Copy" button gives the exact text with its tags.
 * @param messages - Messages from `buildMessages`.
 * @returns The text to paste.
 */
export function promptAsText(messages: ChatMessage[]): string {
  const system = messages.find((message) => message.role === 'system')?.content ?? ''
  const user = messages
    .filter((message) => message.role === 'user')
    .map((message) => message.content)
    .join('\n\n')
  return `${system.trim()}

---

${user.trim()}

---

Présentation de votre réponse : mettez TOUTE votre réponse (balises comprises) dans un unique bloc de code délimité par \`\`\`, sans aucun texte avant ou après, pour que je puisse la copier en un clic.`
}
