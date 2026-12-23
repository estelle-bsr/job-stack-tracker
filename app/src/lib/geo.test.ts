import { describe, expect, it } from 'vitest'
import { straightLineDistanceKm, formatMinutes, geoQuery } from './geo'

describe('geoQuery', () => {
  it('uses the address when given, else the city', () => {
    expect(geoQuery({ address: '12 rue de la Paix, 75002 Paris', location: 'Paris' })).toBe(
      '12 rue de la Paix, 75002 Paris',
    )
    expect(geoQuery({ address: '', location: 'Lyon (télétravail)' })).toBe('Lyon')
    expect(geoQuery({ address: '', location: 'Nantes, Rennes' })).toBe('Nantes')
  })

  it('places nothing for fully remote jobs or without location', () => {
    expect(geoQuery({ address: '', location: 'Télétravail' })).toBe('')
    expect(geoQuery({ address: '', location: '' })).toBe('')
  })
})

describe('travel helpers', () => {
  it('computes the straight-line distance', () => {
    expect(straightLineDistanceKm({ lat: 48.8566, lon: 2.3522 }, { lat: 45.764, lon: 4.8357 })).toBeCloseTo(392, -1)
  })

  it('formats durations', () => {
    expect(formatMinutes(42)).toBe('42 min')
    expect(formatMinutes(95)).toBe('1 h 35')
  })
})
