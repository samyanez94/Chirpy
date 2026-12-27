export function searchError(query: string): string | null {
  const length = Array.from(query.trim()).length
  if (query.includes('\0')) return 'Remove null characters from your search.'
  if (length < 2 || length > 100) return 'Enter 2–100 characters to search.'
  return null
}
