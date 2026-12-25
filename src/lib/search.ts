import { LOCAL_WORDS } from '@/constants/localWords'
import { likeness, plain } from '@/lib/sound'
import type { Product } from '@/types/db'

/** How alike a product has to sound to be shown, from 0 to 1. Lower finds more and is wrong more often. */
const ENOUGH = 0.8
/** Results this far below the best one are left out, so that a good match is not buried. */
const NEAR_BEST = 0.1

/**
 * Local search across English and Kannada names plus brand. No network.
 *
 * What is typed is first looked for as it is. When no word starts with it, products that sound like it are tried,
 * which finds Kannada typed in English letters ("haalu") and small slips ("tamato").
 */
export function searchProducts(products: Product[], q: string): Product[] {
  const needle = q.trim().toLowerCase()
  if (!needle) return products
  const texts = (p: Product) => [p.name, p.name_kn, p.brand].map((t) => t?.toLowerCase() ?? '')
  const hits = products.filter((p) => texts(p).some((t) => t.includes(needle)))
  if (hits.some((p) => texts(p).some((t) => startsAWord(t, needle)))) return hits
  // Found only inside longer words, as "akki" (rice) is in "Avalakki": products with the word itself go first.
  const alike = soundingLike(products, needle).filter((m) => hits.length === 0 || m.score === 1).map((m) => m.product)
  return [...alike, ...hits.filter((p) => !alike.includes(p))]
}

function startsAWord(text: string, needle: string): boolean {
  for (let i = text.indexOf(needle); i >= 0; i = text.indexOf(needle, i + 1)) {
    if (!/[\p{L}\p{M}\p{N}]/u.test(text.charAt(i - 1))) return true
  }
  return false
}

interface Match { product: Product; score: number }

function soundingLike(products: Product[], q: string): Match[] {
  const words = plain(q).split(' ')
  const joined = words.join('')
  if (joined.length < 2) return []
  // Every word has to match a word of the product. The last one may still be being typed.
  const byWord = nearBest(products, (names) => {
    const parts = names.flatMap((n) => n.split(' '))
    const scores = words.map((w, i) => Math.max(...parts.map((part) => likeness(w, part, i === words.length - 1))))
    return Math.min(...scores) < ENOUGH ? 0 : scores.reduce((a, b) => a + b, 0) / scores.length
  })
  if (byWord.length > 0) return byWord
  // "togribele" for "togari bele", and "bale hannu" for "balehannu".
  return nearBest(products, (names) => Math.max(...names.map((n) => likeness(joined, n.replace(/ /g, ''), true))))
}

function nearBest(products: Product[], score: (names: string[]) => number): Match[] {
  const matches = products.map((product) => ({ product, score: score(plainNames(product)) }))
  const least = Math.max(ENOUGH, ...matches.map((m) => m.score - NEAR_BEST))
  return matches.filter((m) => m.score >= least).sort((a, b) => b.score - a.score)
}

/** Kept per product, because the same ones are compared again at every key press. */
const known = new WeakMap<Product, string[]>()

function plainNames(p: Product): string[] {
  let names = known.get(p)
  if (!names) {
    const local = (p.name_kn ?? '').normalize('NFC').split(' ').map((w) => LOCAL_WORDS[w] ?? '').join(' ')
    names = [p.name_kn ?? '', p.name, p.brand ?? '', local].map(plain).filter(Boolean)
    known.set(p, names)
  }
  return names
}
