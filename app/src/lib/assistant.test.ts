import { describe, expect, it } from 'vitest'
import { CHAT_SITES, chatUrl, MAX_PREFILL_URL, parseOutput } from './assistant'

describe('parseOutput', () => {
  it('splits letter and notes', () => {
    const result = parseOutput(
      '<lettre>\nBonjour,\n\nCordialement\n</lettre>\n<notes>\n- Ajouter [Nom]\n- Pas de Docker dans le CV\n</notes>',
      'letter',
    )
    expect(result.body).toBe('Bonjour,\n\nCordialement')
    expect(result.notes).toEqual(['Ajouter [Nom]', 'Pas de Docker dans le CV'])
  })

  it('reads the CV', () => {
    expect(parseOutput('<cv>\n# Ana Dupont\n## Profil\n</cv><notes>- ok</notes>', 'cv')).toEqual({
      body: '# Ana Dupont\n## Profil',
      notes: ['ok'],
    })
  })

  it('handles a partial answer while streaming', () => {
    expect(parseOutput('<let', 'letter').body).toBe('')
    expect(parseOutput('<lettre>\nBonjour, je', 'letter').body).toBe('Bonjour, je')
    expect(parseOutput('<lettre>\nBonjour</let', 'letter').body).toBe('Bonjour')
    expect(parseOutput('<lettre>A</lettre>\n<notes>\n- un', 'letter').notes).toEqual(['un'])
  })

  it('tolerates format deviations of small models', () => {
    expect(parseOutput('Madame, Monsieur\n<notes>- x</notes>', 'letter')).toEqual({
      body: 'Madame, Monsieur',
      notes: ['x'],
    })
    expect(parseOutput('<cv>\n```markdown\n# Ana\n```\n</cv>', 'cv').body).toBe('# Ana')
  })

  it('splits letter and CV when both are requested', () => {
    const raw = '<lettre>\nBonjour\n</lettre>\n<cv>\n# Ana\n</cv>\n<notes>\n- un\n</notes>'
    expect(parseOutput(raw, 'letter')).toEqual({ body: 'Bonjour', notes: ['un'] })
    expect(parseOutput(raw, 'cv')).toEqual({ body: '# Ana', notes: ['un'] })
    // While the letter is being written, the CV is still empty.
    expect(parseOutput('<lettre>\nBonj', 'cv').body).toBe('')
  })
})

describe('chatUrl', () => {
  const site = (id: string) => CHAT_SITES.find((candidate) => candidate.id === id)!
  it('prefills the request when the site allows it', () => {
    const result = chatUrl(site('chatgpt'), 'Écris une lettre & un CV')
    expect(result.prefilled).toBe(true)
    expect(result.url).toBe('https://chatgpt.com/?q=' + encodeURIComponent('Écris une lettre & un CV'))
  })
  it('opens the site empty when the request is too long or not supported', () => {
    expect(chatUrl(site('chatgpt'), 'x'.repeat(MAX_PREFILL_URL))).toEqual({
      url: 'https://chatgpt.com/',
      prefilled: false,
    })
    expect(chatUrl(site('gemini'), 'court')).toEqual({ url: 'https://gemini.google.com/app', prefilled: false })
  })
})
