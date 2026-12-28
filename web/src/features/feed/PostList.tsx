import { useEffect, useRef, useState } from 'react'
import { Bird, Heart } from 'lucide-react'
import type { FeedPage } from '../../api/client'
import styles from './Feed.module.css'

type Post = FeedPage['posts'][number]

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

function timestamp(date: Date, now: number) {
  const minutes = Math.floor((now - date.getTime()) / 60000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return relative.format(-minutes, 'minute')
  if (minutes < 1440) return relative.format(-Math.floor(minutes / 60), 'hour')
  if (minutes < 10080) return relative.format(-Math.floor(minutes / 1440), 'day')
  return date.toLocaleDateString(undefined, { dateStyle: 'medium' })
}

function PostRow({ post, now }: { post: Post; now: number }) {
  const [brokenAvatar, setBrokenAvatar] = useState<string>()
  const [brokenImage, setBrokenImage] = useState<string>()
  const { author, imageURL, likeCount } = post
  const { avatarURL } = author
  const date = new Date(post.createdAt)
  return (
    <article className={styles.post}>
      <header>
        {avatarURL && brokenAvatar !== avatarURL
          ? <img alt="" src={avatarURL} onError={() => setBrokenAvatar(avatarURL)} />
          : <Bird aria-hidden />}
        <div><strong>{author.displayName}</strong> <span>@{author.username}</span></div>
        <time dateTime={post.createdAt} title={date.toLocaleString()}>{timestamp(date, now)}</time>
      </header>
      <p>{post.text}</p>
      {imageURL && (brokenImage === imageURL
        ? <span>Image unavailable</span>
        : <img src={imageURL} loading="lazy" alt={`Photo by ${author.displayName}`}
            onError={() => setBrokenImage(imageURL)} />)}
      <footer>
        <Heart size={18} aria-hidden fill={post.isLiked ? 'currentColor' : 'none'} />
        {likeCount} {likeCount === 1 ? 'like' : 'likes'}
      </footer>
    </article>
  )
}

type Props = {
  posts: Post[]
  hasMore: boolean
  busy: boolean
  loadingMore: boolean
  failed: boolean
  autoLoad: boolean
  loadMore: () => void
}

export function PostList({ posts, hasMore, busy, loadingMore, failed, autoLoad, loadMore }: Props) {
  const [now, setNow] = useState(Date.now)
  const trigger = useRef<HTMLDivElement>(null)
  const seen = new Set<string>()
  const rows = posts.filter(({ id }) => {
    if (seen.has(id)) return false
    seen.add(id)
    return true
  })

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!hasMore || busy || !autoLoad || !trigger.current || !window.IntersectionObserver) return
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) loadMore()
    })
    observer.observe(trigger.current)
    return () => observer.disconnect()
  }, [hasMore, busy, autoLoad, loadMore])

  return (
    <div className={styles.list}>
      {!rows.length && !hasMore && <p role="status">No posts yet.</p>}
      {rows.map((post, index) => (
        <div key={post.id} ref={index === Math.max(0, rows.length - 5) ? trigger : undefined}>
          <PostRow post={post} now={now} />
        </div>
      ))}
      {failed && <p role="alert">Couldn’t load more posts.</p>}
      {hasMore && (
        <button disabled={busy} onClick={loadMore}>
          {loadingMore ? 'Loading more…' : failed ? 'Try again' : 'Load more'}
        </button>
      )}
    </div>
  )
}
