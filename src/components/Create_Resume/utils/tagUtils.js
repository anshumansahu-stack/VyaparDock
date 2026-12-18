// ---------------------------------------------------------------------------
// tagUtils.js — skill-tag validation, sanitization & capitalization rules.
//
// Mirrors the inline validator used by TagInput.jsx / TagInputNoLimit.jsx:
// a valid tag is at most 25 characters and matches ^[\p{L}0-9\s+#./-]+$.
//
// sanitizeSkillTagList() checks EXISTING skill tags against that regex: any
// invalid tag (compound strings like "python, java" or "react&redux", or tags
// carrying disallowed separators) is split/compressed into valid smaller tags
// matching the regex, every tag is capitalized (first letter uppercased while
// internal camelCase/acronyms are preserved, e.g. "fastAPI" -> "FastAPI") and
// the result is deduplicated case-insensitively in first-seen order.
// ---------------------------------------------------------------------------

// Shared canonical skill-tag casing dictionary (byte-identical copy maintained
// in VyaparDock_Backend/pipeline/skillWords/canonicalTags.json — the two
// repos deploy separately, so no cross-repo import). Maps lowercase skill keys
// to their exact industry-standard casing: mysql -> MySQL, mongodb -> MongoDB,
// power bi -> Power BI, postgresql -> PostgreSQL, nodejs -> Node.js,
// github -> GitHub, aws -> AWS, … No AI model is involved — pure lookup.
import canonicalTags from './canonicalTags.json' with { type: 'json' }

const CANONICAL_TAG_LOOKUP = new Map(
  Object.entries(canonicalTags).map(([key, value]) => [key.trim().toLowerCase(), value])
)

export const TAG_MAX_LEN = 25
export const TAG_VALIDATION_REGEX = /^[\p{L}0-9\s+#./-]+$/u
// Chars NOT allowed inside a tag — used to split compound/invalid strings
// (commas, pipes, ampersands, semicolons, …). Dots and UNPADDED slashes stay
// VALID tag characters, so tech terms like "Node.js", "Next.js" and "C++/Java"
// are never erroneously split.
const TAG_DISALLOWED_CHARS_REGEX = /[^\p{L}0-9\s+#./-]+/gu
// Padded " / " compounds (e.g. "react / redux") are invalid compound
// separators and ARE split — unlike unpadded slashes.
const TAG_PADDED_SLASH_REGEX = /\s+\/\s+/g

// A tag is valid when it is a string of <= 25 chars made only of letters,
// digits, spaces and the basic symbols # + . / -.
export const isValidTag = (tag) =>
  typeof tag === 'string' &&
  tag.length <= TAG_MAX_LEN &&
  TAG_VALIDATION_REGEX.test(tag)

// Capitalizes a skill tag with canonical casing first:
//  1. looks up tag.trim().toLowerCase() in canonicalTags.json and returns the
//     exact industry-standard value when matched ("mysql" -> "MySQL",
//     "power bi" -> "Power BI", "nodejs" -> "Node.js", "github" -> "GitHub",
//     "aws" -> "AWS");
//  2. otherwise falls back to tag[0].toUpperCase() + tag.slice(1) so unknown/
//     custom tags still preserve internal user casing ("fastAPI" -> "FastAPI").
export const capitalizeTag = (tag) => {
  if (typeof tag !== 'string' || tag.length === 0) return tag
  const canonical = CANONICAL_TAG_LOOKUP.get(tag.trim().toLowerCase())
  if (canonical) return canonical
  return tag[0].toUpperCase() + tag.slice(1)
}

// Splits one raw tag into candidate fragments:
//  1. on every disallowed character (commas, pipes, semicolons, ampersands, …);
//  2. on padded " / " compounds (dots & unpadded slashes stay intact);
//  3. fragments longer than TAG_MAX_LEN are further compressed on whitespace;
// fragments/words that still cannot match the validation regex (e.g. a single
// over-long unsplittable word) are dropped.
const splitRawTag = (raw) => {
  const fragments = []
  const pushFragment = (piece) => {
    const trimmed = piece.trim()
    if (!trimmed) return
    if (trimmed.length <= TAG_MAX_LEN) {
      fragments.push(trimmed)
      return
    }
    // Compound over-long fragment: compress by splitting on whitespace.
    trimmed
      .split(/\s+/)
      .map((word) => word.trim())
      .filter(Boolean)
      .forEach((word) => fragments.push(word))
  }
  String(raw)
    .split(TAG_DISALLOWED_CHARS_REGEX)
    .forEach((chunk) => {
      chunk.split(TAG_PADDED_SLASH_REGEX).forEach(pushFragment)
    })
  return fragments
}

// Sanitizes an existing tag list (arrays or comma-separated strings) against
// the validation regex: invalid tags are split/compressed into valid smaller
// tags, every tag is capitalized, and the result is deduplicated
// case-insensitively while preserving first-seen order. Pass `maxTags` to
// additionally cap the output length (e.g. the 5-tag project skillstack).
export const sanitizeSkillTagList = (tags, { maxTags = null } = {}) => {
  const source = Array.isArray(tags)
    ? tags
    : typeof tags === 'string'
      ? tags.split(',')
      : []
  const result = []
  const seen = new Set()
  for (const raw of source) {
    if (typeof raw !== 'string') continue
    for (const fragment of splitRawTag(raw)) {
      // Drop anything that still cannot match the validation regex after
      // splitting/compression (over-long single words, empty fragments…).
      if (!isValidTag(fragment)) continue
      const capitalized = capitalizeTag(fragment.trim())
      if (!capitalized) continue
      const key = capitalized.toLowerCase()
      if (seen.has(key)) continue
      seen.add(key)
      result.push(capitalized)
      if (maxTags !== null && result.length >= maxTags) return result
    }
  }
  return result
}