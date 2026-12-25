/**
 * Comparing words by sound, so that "haalu", "halu" and ಹಾಲು are the same word.
 *
 * There is no one way to type Kannada in English letters. Both sides are brought to one plain spelling first
 * and then compared with room for a small slip.
 */

const LETTERS: Record<string, string> = {
  ಅ: 'a', ಆ: 'a', ಇ: 'i', ಈ: 'i', ಉ: 'u', ಊ: 'u', ಋ: 'ru', ಎ: 'e', ಏ: 'e', ಐ: 'ai', ಒ: 'o', ಓ: 'o', ಔ: 'au',
}
/** Written after a consonant in place of its own "a". The last one leaves the consonant without a vowel. */
const SIGNS: Record<string, string> = {
  '\u0cbe': 'a', '\u0cbf': 'i', '\u0cc0': 'i', '\u0cc1': 'u', '\u0cc2': 'u', '\u0cc3': 'ru', '\u0cc6': 'e',
  '\u0cc7': 'e', '\u0cc8': 'ai', '\u0cca': 'o', '\u0ccb': 'o', '\u0ccc': 'au', '\u0ccd': '',
}
const CONSONANTS: Record<string, string> = {
  ಕ: 'k', ಖ: 'k', ಗ: 'g', ಘ: 'g', ಙ: 'n', ಚ: 'c', ಛ: 'c', ಜ: 'j', ಝ: 'j', ಞ: 'n', ಟ: 't', ಠ: 't', ಡ: 'd', ಢ: 'd',
  ಣ: 'n', ತ: 't', ಥ: 't', ದ: 'd', ಧ: 'd', ನ: 'n', ಪ: 'p', ಫ: 'p', ಬ: 'b', ಭ: 'b', ಮ: 'm', ಯ: 'y', ರ: 'r', ಱ: 'r',
  ಲ: 'l', ವ: 'v', ಶ: 's', ಷ: 's', ಸ: 's', ಹ: 'h', ಳ: 'l',
}

function romanise(text: string): string {
  const chars = [...text.normalize('NFC')]
  return chars.map((ch, i) => {
    const next = chars[i + 1] ?? ' '
    const consonant = CONSONANTS[ch]
    if (consonant) return next in SIGNS ? consonant : `${consonant}a`
    // The nasal dot is an "m" before a lip sound and at the end of a word, and an "n" elsewhere.
    if (ch === '\u0c82') return /[ಪಫಬಭಮ\s]/.test(next) ? 'm' : 'n'
    return LETTERS[ch] ?? SIGNS[ch] ?? ch
  }).join('')
}

/** Spellings that stand for the same sound, applied in this order. */
const SAME_SOUND: Array<[RegExp, string]> = [
  [/[\u200c\u200d]/g, ''], [/[^a-z]+/g, ' '],
  [/ph|f/g, 'p'], [/([bcdgjkt])h/g, '$1'], [/sh/g, 's'], [/z/g, 'j'], [/w/g, 'v'], [/x/g, 'ks'], [/q/g, 'k'],
  [/ee/g, 'i'], [/oo/g, 'u'], [/\bye/g, 'e'], [/yi/g, 'i'],
  [/(.)\1+/g, '$1'],
]

/** One plain spelling, in the letters a to z, for text in either script. */
export function plain(text: string): string {
  return SAME_SOUND.reduce((t, [from, to]) => t.replace(from, to), romanise(text).toLowerCase()).trim()
}

const isVowel = (c: string) => 'aeiouy'.includes(c)
/** Vowels are what people drop and swap ("mosru" for "mosaru"), so a slip there counts half. */
const missing = (c: string) => (isVowel(c) ? 0.5 : 1)
const swapped = (a: string, b: string) => (a === b ? 0 : isVowel(a) && isVowel(b) ? 0.5 : 1)

/**
 * How alike two plain words are, from 0 to 1 (edit distance over length). While a word is `unfinished`, it is also
 * compared with the beginning of the other, a little below a match with all of it.
 */
export function likeness(typed: string, word: string, unfinished: boolean): number {
  let row = [0]
  for (const c of word) row.push((row[row.length - 1] ?? 0) + missing(c))
  for (const t of typed) {
    const next = [(row[0] ?? 0) + missing(t)]
    for (let j = 0; j < word.length; j++) {
      const w = word.charAt(j)
      next.push(Math.min((row[j] ?? 0) + swapped(t, w), (row[j + 1] ?? 0) + missing(t), (next[j] ?? 0) + missing(w)))
    }
    row = next
  }
  const whole = 1 - (row[word.length] ?? 0) / Math.max(typed.length, word.length)
  return unfinished ? Math.max(whole, 0.9 - Math.min(...row) / typed.length) : whole
}
