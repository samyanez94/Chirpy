import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Bird, ChevronRight, Heart, Trash2, X } from 'lucide-react'
import { useLike } from './likes'
import { skipToken, useIsMutating, useQuery } from '@tanstack/react-query'
import { useDeletePost } from './deletion'
import type { Post, Profile } from '../../api/client'
import styles from './Feed.module.css'

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

function timestamp(date: Date, now: number) {
  const minutes = Math.floor((now - date.getTime()) / 60000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return relative.format(-minutes, 'minute')
  if (minutes < 1440) return relative.format(-Math.floor(minutes / 60), 'hour')
  if (minutes < 10080) return relative.format(-Math.floor(minutes / 1440), 'day')
  return date.toLocaleDateString(undefined, { dateStyle: 'medium' })
}

function PostRow({ post, now, onOpen }: { post: Post; now: number; onOpen?: () => void }) {
  const like = useLike(post)
  const [brokenAvatar, setBrokenAvatar] = useState<string>()
  const [brokenImage, setBrokenImage] = useState<string>()
  const { author, imageURL, likeCount } = post
  const countLabel = `${likeCount} ${likeCount === 1 ? 'like' : 'likes'}`
  const { avatarURL } = author
  const date = new Date(post.createdAt)
  return (
    <article className={styles.post}>
      <header>
        {avatarURL && brokenAvatar !== avatarURL ? (
          <img alt="" src={avatarURL} onError={() => setBrokenAvatar(avatarURL)} />
        ) : (
          <Bird aria-hidden />
        )}
        <div>
          <strong>{author.displayName}</strong> <span>@{author.username}</span>
        </div>
        {onOpen && (
          <time dateTime={post.createdAt} title={date.toLocaleString()}>
            {timestamp(date, now)}
          </time>
        )}
      </header>
      <p>{post.text}</p>
      {imageURL &&
        (brokenImage === imageURL ? (
          <span>Image unavailable</span>
        ) : (
          <img
            src={imageURL}
            loading="lazy"
            alt={`Photo by ${author.displayName}`}
            onError={() => setBrokenImage(imageURL)}
          />
        ))}
      {!onOpen && (
        <time dateTime={post.createdAt}>
          {date.toLocaleString(undefined, { dateStyle: 'long', timeStyle: 'short' })}
        </time>
      )}
      <footer>
        <button
          className={styles.like}
          aria-pressed={post.isLiked}
          aria-label={`${post.isLiked ? 'Unlike' : 'Like'} post, ${countLabel}`}
          disabled={like.pending}
          onClick={like.toggle}
        >
          <Heart size={18} aria-hidden fill={post.isLiked ? 'currentColor' : 'none'} />
          <span>{countLabel}</span>
        </button>
        {onOpen && (
          <button
            className={styles.open}
            aria-haspopup="dialog"
            aria-label={`View post by ${author.displayName}: ${post.text}`}
            onClick={(event) => {
              event.currentTarget.focus({ preventScroll: true })
              onOpen()
            }}
          >
            View post <ChevronRight size={16} aria-hidden />
          </button>
        )}
      </footer>
      {like.failed && <small role="alert">Couldn’t update the like. Tap the heart to retry.</small>}
    </article>
  )
}

function PostDetail({ post, now, close }: { post: Post; now: number; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const confirmation = useRef<HTMLDialogElement>(null)
  const { data: profile } = useQuery<Profile>({ queryKey: ['profile'], queryFn: skipToken })
  const deletion = useDeletePost(post.id, close)
  const busy = useIsMutating({ mutationKey: ['post', post.id] }) > 0
  useLayoutEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      className={styles.detail}
      aria-labelledby="post-title"
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
    >
      <header>
        <h2 id="post-title">Post</h2>
        <button aria-label="Close post" onClick={close}>
          <X aria-hidden />
        </button>
      </header>
      <PostRow post={post} now={now} />
      {profile?.id === post.author.id && (
        <div className={styles.actions}>
          <button
            disabled={busy}
            onClick={() => {
              deletion.reset()
              confirmation.current?.showModal()
            }}
          >
            <Trash2 aria-hidden size={18} /> Delete post
          </button>
          <dialog
            ref={confirmation}
            aria-labelledby="confirm-title"
            aria-describedby="consequence"
            onCancel={(event) => {
              event.stopPropagation()
              if (busy) event.preventDefault()
            }}
          >
            <h2 id="confirm-title">Delete this post?</h2>
            <p id="consequence">
              This permanently removes the post and its likes for everyone using @{profile.username}
              .
            </p>
            {deletion.failed && <p role="alert">Couldn’t delete this post. Try again.</p>}
            <footer>
              <button disabled={busy} onClick={() => confirmation.current?.close()}>
                Cancel
              </button>
              <button disabled={busy} onClick={deletion.confirm}>
                {busy ? 'Deleting…' : 'Delete'}
              </button>
            </footer>
          </dialog>
        </div>
      )}
    </dialog>
  )
}

type Props = {
  emptyMessage: string
  posts: Post[]
  hasMore: boolean
  busy: boolean
  loadingMore: boolean
  failed: boolean
  autoLoad: boolean
  loadMore: () => void
}

export function PostList({
  emptyMessage,
  posts,
  hasMore,
  busy,
  loadingMore,
  failed,
  autoLoad,
  loadMore,
}: Props) {
  const location = useLocation()
  const navigate = useNavigate()
  const selected = posts.find((post) => post.id === location.state?.postId)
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
    if (
      selected ||
      !hasMore ||
      busy ||
      !autoLoad ||
      !trigger.current ||
      !window.IntersectionObserver
    )
      return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) loadMore()
    })
    observer.observe(trigger.current)
    return () => observer.disconnect()
  }, [selected, hasMore, busy, autoLoad, loadMore])

  return (
    <div className={styles.list}>
      {!rows.length && !hasMore && <p role="status">{emptyMessage}</p>}
      {rows.map((post, index) => (
        <div key={post.id} ref={index === Math.max(0, rows.length - 5) ? trigger : undefined}>
          <PostRow
            post={post}
            now={now}
            onOpen={() => {
              // Keep the originating list mounted and give the dialog its own history entry.
              navigate(location.pathname + location.search, { state: { postId: post.id } })
            }}
          />
        </div>
      ))}
      {selected && <PostDetail post={selected} now={now} close={() => navigate(-1)} />}
      {failed && <p role="alert">Couldn’t load more posts.</p>}
      {hasMore && (
        <button disabled={busy} onClick={loadMore}>
          {loadingMore ? 'Loading more…' : failed ? 'Try again' : 'Load more'}
        </button>
      )}
    </div>
  )
}
