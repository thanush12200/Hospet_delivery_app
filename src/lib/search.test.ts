import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseCsv } from './csv'
import { searchProducts } from './search'
import type { Product } from '@/types/db'

const p = (name: string, name_kn: string | null, brand: string | null): Product => ({
  id: name, category_id: 'c', name, name_kn, brand, unit_label: '1 kg', mrp_paise: 100,
  image_url: null, sort_order: 0, is_active: true, description: null, sale_price_paise: null,
})
const products = [
  p('Sona Masoori Rice', 'ಸೋನಾ ಮಸೂರಿ ಅಕ್ಕಿ', 'Local'),
  p('Toor Dal', 'ತೊಗರಿ ಬೇಳೆ', null),
  p('Tea Powder', 'ಚಹಾ ಪುಡಿ', 'Red Label'),
]

describe('searchProducts', () => {
  it('returns everything for an empty query', () => {
    expect(searchProducts(products, '   ')).toHaveLength(3)
  })
  it('matches English names case-insensitively', () => {
    expect(searchProducts(products, 'RICE').map((x) => x.name)).toEqual(['Sona Masoori Rice'])
  })
  it('matches Kannada names', () => {
    expect(searchProducts(products, 'ಬೇಳೆ').map((x) => x.name)).toEqual(['Toor Dal'])
  })
  it('matches brand', () => {
    expect(searchProducts(products, 'red label').map((x) => x.name)).toEqual(['Tea Powder'])
  })
})

/** The shop's own starter catalogue. */
const shop = parseCsv(readFileSync('catalogue/faa-catalogue.csv', 'utf8')).rows
  .map((r) => p(r.name ?? '', r.name_kn || null, r.brand || null))
const names = (q: string) => [...new Set(searchProducts(shop, q).map((x) => x.name))]

describe('Kannada typed in English letters', () => {
  it.each([
    ['haalu', 'Milk'], ['motte', 'Eggs'], ['sakkare', 'Sugar'], ['uppu', 'Salt'], ['eerulli', 'Onion'],
    ['togari bele', 'Toor Dal'], ['godhi hittu', 'Whole Wheat Atta'], ['bellulli', 'Garlic'],
  ])('%s finds %s', (q, name) => expect(names(q)[0]).toBe(name))

  it.each([
    ['halu', 'Milk'], ['mosru', 'Curd'], ['sakre', 'Sugar'], ['irulli', 'Onion'], ['thuppa', 'Ghee'],
    ['togribele', 'Toor Dal'], ['bale hannu', 'Banana'], ['kottambri soppu', 'Coriander Leaves'],
  ])('%s, spelled another way, finds %s', (q, name) => expect(names(q)[0]).toBe(name))

  it('puts a whole word before a word that only contains it', () => {
    expect(names('akki').slice(0, 3)).toEqual(expect.arrayContaining(['Basmati Rice', 'Idli Rice', 'Sona Masoori Rice']))
    expect(names('akki').at(-1)).toBe('Poha / Avalakki')
  })
  it('shows results while the word is still being typed', () => {
    expect(names('sakk')).toContain('Sugar')
  })
  it('does not bury a good match under loose ones', () => {
    expect(names('bella')).toEqual(['Jaggery'])
  })
  it('knows the words people use here', () => {
    expect(names('ulligaddi')[0]).toBe('Onion')
    expect(names('shenga')[0]).toBe('Groundnut')
  })
  it('forgives a slip in English too', () => {
    expect(names('tamato')).toEqual(['Tomato'])
  })
  it.each(['chicken', 'badanekayi', 'mobile', 'xyz', '12', '?'])('finds nothing for %s, which the shop does not sell', (q) => {
    expect(names(q)).toEqual([])
  })
})

describe('searches that already worked', () => {
  const before = (q: string) => shop.filter((x) => [x.name, x.name_kn, x.brand].some((t) => t?.toLowerCase().includes(q.toLowerCase())))
  const words = [...new Set(shop.flatMap((x) => [x.name, x.name_kn, x.brand].flatMap((t) => (t ? [t, ...t.split(/[\s/]+/)] : []))))].filter((w) => /[\p{L}\p{N}]/u.test(w))
  it('gives the same results for every English, Kannada and brand word in the catalogue', () => {
    expect(words.length).toBeGreaterThan(200)
    for (const w of words) expect(searchProducts(shop, w).map((x) => x.name), w).toEqual(before(w).map((x) => x.name))
  })
})
