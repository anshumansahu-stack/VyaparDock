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

export const TAG_MAX_LEN = 25
export const TAG_VALIDATION_REGEX = /^[\p{L}0-9\s+#./-]+$/u
// Chars NOT allowed inside a tag — used to split compound/invalid strings.
const TAG_DISALLOWED_CHARS_REGEX = /[^\p{L}0-9\s+#./-]+/gu

// A tag is valid when it is a string of <= 25 chars made only of letters,
// digits, spaces and the basic symbols # + . / -.
export const isValidTag = (tag) =>
  typeof tag === 'string' &&
  tag.length <= TAG_MAX_LEN &&
  TAG_VALIDATION_REGEX.test(tag)

// Ensures every tag starts with an uppercase first letter while preserving
// internal camelCase/acronyms ("fastAPI" -> "FastAPI", "Power BI" -> "Power BI").
export const capitalizeTag = (tag) =>
  typeof tag === 'string' && tag.length > 0 ? tag[0].toUpperCase() + tag.slice(1) : tag

// Splits one raw tag into candidate fragments:
//  1. on every disallowed character (commas, semicolons, ampersands, …);
//  2. fragments longer than TAG_MAX_LEN are further compressed on whitespace;
// fragments/words that still cannot match the validation regex (e.g. a single
// over-long unsplittable word) are dropped.
const splitRawTag = (raw) => {
  const fragments = []
  String(raw)
    .split(TAG_DISALLOWED_CHARS_REGEX)
    .forEach((fragment) => {
      const trimmed = fragment.trim()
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