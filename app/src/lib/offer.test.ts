import { describe, expect, it } from 'vitest'
import { emptyDraft } from './applications'
import { extractOfferDetails, fillFromDescription } from './offer'

const WTTJ_LIKE = `Descriptif du poste
Tu rejoindras l'équipe produit pour développer notre application React.
Stage de 6 mois, à partir de mars 2027.

Profil recherché
Tu maîtrises TypeScript. 2 ans d'expérience en alternance appréciés.

Informations complémentaires
Salaire : 1 200 € brut / mois
Télétravail : 2 jours par semaine
Adresse : 12 rue de la Paix, 75002 Paris

Nos avantages
Tickets restaurant Swile
Mutuelle prise en charge à 100 %
Remboursement du Pass Navigo à 50 %

Déroulement des entretiens
Un appel RH puis un test technique.`

describe('extractOfferDetails', () => {
  it('copies details from a structured job ad', () => {
    expect(extractOfferDetails(WTTJ_LIKE)).toEqual({
      address: '12 rue de la Paix, 75002 Paris',
      salary: '1 200 € brut / mois',
      duration: '6 mois',
      startDate: 'à partir de mars 2027',
      remote: '2 jours par semaine',
      benefits: 'Tickets restaurant Swile\nMutuelle prise en charge à 100 %\nRemboursement du Pass Navigo à 50 %',
    })
  })

  it('finds details in sentences without labels', () => {
    const result = extractOfferDetails(
      'CDI basé au 3 avenue Victor Hugo 69002 Lyon. Rémunération entre 38 et 42 k€ brut annuel selon profil. Le télétravail est possible deux jours par semaine. Poste à pourvoir dès que possible.',
    )
    expect(result.address).toBe('3 avenue Victor Hugo 69002 Lyon')
    expect(result.salary).toMatch(/^38 et 42 k€ brut annuel/)
    expect(result.remote).toBe('Le télétravail est possible deux jours par semaine.')
    expect(result.startDate).toBe('dès que possible')
  })

  it('invents nothing when the ad says nothing', () => {
    expect(extractOfferDetails('Nous cherchons un développeur React motivé avec 3 ans d’expérience.')).toEqual({})
  })

  it('does not mistake required experience for contract duration', () => {
    expect(extractOfferDetails('Contrat en CDI. Vous avez 2 ans d’expérience minimum.').duration).toBeUndefined()
  })

  it('reads benefits written on one line', () => {
    expect(extractOfferDetails('Avantages : mutuelle, tickets resto ; RTT').benefits).toBe(
      'mutuelle\ntickets resto\nRTT',
    )
  })
})

describe('fillFromDescription', () => {
  it('fills only empty fields', () => {
    const { draft, filled } = fillFromDescription({ ...emptyDraft(), description: WTTJ_LIKE, salary: '1 300 €' })
    expect(draft.salary).toBe('1 300 €')
    expect(draft.remote).toBe('2 jours par semaine')
    expect(filled).not.toContain('salary')
  })
})
