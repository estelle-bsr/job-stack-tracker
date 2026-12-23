import { describe, expect, it } from 'vitest'
import { buildMessages, missingInputs, promptAsText, SYSTEM_PROMPT, type PromptInput } from './prompts'

const input: PromptInput = {
  kind: 'letter',
  cv: 'Dev React, 2 ans chez Acme',
  template: 'Madame, Monsieur, …',
  job: { company: 'Doctolib', position: 'Dev Front', description: 'Vous développerez en React/TypeScript.' },
  options: { tone: 'dynamique', language: 'en', instructions: 'Dispo en mars' },
}

describe('missingInputs', () => {
  it('always requires the CV and the job ad', () => {
    expect(missingInputs({ ...input, cv: '', job: { ...input.job, description: '' } })).toEqual([
      'votre CV',
      "le texte de l'annonce",
    ])
    expect(missingInputs({ ...input, kind: 'both', cv: '' })).toEqual(['votre CV'])
  })

  it('accepts a letter without template', () => {
    expect(missingInputs({ ...input, template: '' })).toEqual([])
    expect(missingInputs({ ...input, kind: 'both', template: '' })).toEqual([])
  })
})

describe('buildMessages', () => {
  const letter = buildMessages(input, '13/12/2026')
  const cv = buildMessages({ ...input, kind: 'cv' }, '13/12/2026')

  it('contains rules, profile, offer and task', () => {
    expect(letter[0]).toEqual({ role: 'system', content: SYSTEM_PROMPT })
    const user = letter[1].content
    expect(user).toContain('<cv>\nDev React')
    expect(user).toContain('Entreprise : Doctolib\nPoste : Dev Front\n\nVous développerez')
    expect(user).toContain('<lettre>')
    expect(user).toContain('Rédigez en anglais.')
    expect(user).toContain('Dispo en mars')
    expect(cv[1].content).toContain('<cv>\n# Prénom Nom')
  })

  it('shares the same beginning for letter and CV', () => {
    const shared = letter[1].content.slice(0, letter[1].content.indexOf('TÂCHE'))
    expect(shared.length).toBeGreaterThan(50)
    expect(cv[1].content.startsWith(shared)).toBe(true)
  })
})

describe('promptAsText', () => {
  it('merges rules and request into one pasteable text', () => {
    const text = promptAsText(buildMessages(input, '13/12/2026'))
    expect(text.startsWith(SYSTEM_PROMPT.trim())).toBe(true)
    expect(text).toContain('<offre>')
    expect(text).toContain('Doctolib')
    expect(text).toMatch(/bloc de code/)
  })
})

describe('letter depending on provided documents', () => {
  it('writes a full letter without template', () => {
    const user = buildMessages({ ...input, template: '' }, '13/12/2026')[1].content
    expect(user).not.toContain('<lettre_modele>')
    expect(user).toContain("n'a pas de lettre modèle")
  })

  it('requests both documents at once', () => {
    const user = buildMessages({ ...input, kind: 'both' }, '13/12/2026')[1].content
    expect(user).toContain('(1) la lettre de motivation, (2) le CV')
    expect(user.indexOf('<lettre>\n(la lettre')).toBeLessThan(user.indexOf('<cv>\n# Prénom Nom'))
    expect(user).toContain('Ton de la lettre')
  })
})
