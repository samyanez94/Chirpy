import { searchError } from '../../../shared/search'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Search } from 'lucide-react'
import pigeon from '../../../../supabase/assets/posts/pigeon-bagel-v1.jpg'
import { Feed } from '../feed/Feed'
import styles from './SearchPage.module.css'

export function SearchPage() {
  const [params, setParams] = useSearchParams()
  const committed = params.get('q')?.trim() ?? ''
  const [draft, setDraft] = useState(committed)
  const [previous, setPrevious] = useState(committed)

  // Back and Forward change the committed query without an input event.
  if (previous !== committed) {
    setPrevious(committed)
    if (draft.trim() !== committed) setDraft(committed)
  }

  const term = draft.trim()
  const error = searchError(term)
  const pending = term !== committed

  useEffect(() => {
    if (!pending || (error && term)) return
    const timer = setTimeout(() => setParams(term ? { q: term } : {}), 300)
    return () => clearTimeout(timer)
  }, [draft, pending, error, term, setParams])

  return (
    <>
      <title>Search · Chirpy</title>
      <h1>Search</h1>
      <div role="search" className={styles.field}>
        <Search aria-hidden />
        <input type="search" aria-label="Search posts" placeholder="Search posts"
          value={draft} onChange={event => setDraft(event.target.value)}
          aria-invalid={!!term && !!error} aria-describedby={error ? 'search-help' : undefined} />
      </div>
      {!term ? (
        <section className={styles.intro}>
          <img src={pigeon} alt="A pigeon with a bagel" />
          <h2>Looking for crumbs?</h2>
          <p id="search-help">Search the flock’s posts. Try “bagel” or “nest”.</p>
        </section>
      ) : error ? (
        <p role="status" id="search-help">{error}</p>
      ) : pending ? <p role="status">Searching…</p> : <Feed query={term} />}
    </>
  )
}
