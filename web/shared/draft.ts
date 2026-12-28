export const postLimit = 300

export function validateDraft(draft: string) {
  const text = draft.trim()
  const count = Array.from(text).length
  const error = text.includes('\0')
    ? 'Remove null characters before posting.'
    : count > postLimit
      ? 'Shorten your post to 300 characters.'
      : null
  return { text, count, error, valid: count > 0 && !error }
}
