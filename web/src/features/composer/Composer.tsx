import { useRef, useState } from 'react'
import {
  useMutation,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { X } from 'lucide-react'
import { ApiError, createPost, type FeedPage, type Post, type Profile } from '../../api/client'
import { postLimit, validateDraft } from '../../../shared/draft'
import { likeVersion } from '../feed/likes'
import styles from './Composer.module.css'

async function publishToFeeds(client: QueryClient, post: Post) {
  const home = ['feed', 'home']
  // An older refresh must not overwrite the confirmed post.
  await client.cancelQueries({ queryKey: home })
  const hadFeed = !!client.getQueryData(home)
  client.setQueryData<InfiniteData<FeedPage & { version: number }>>(home, (current) => {
    if (!current) {
      return {
        pages: [{ posts: [post], version: likeVersion(client), hasMore: false, nextCursor: null }],
        pageParams: [null],
      }
    }
    return {
      ...current,
      pages: current.pages.map((page, index) => {
        const posts = page.posts.filter((item) => item.id !== post.id)
        if (index === 0) posts.unshift(post)
        return { ...page, posts }
      }),
    }
  })
  if (!hadFeed) void client.invalidateQueries({ queryKey: home })
  void client.invalidateQueries({ queryKey: ['feed', 'profile', post.author.id] })
  void client.invalidateQueries({ queryKey: ['search'] })
}

export function Composer({ profile }: { profile: Profile }) {
  const client = useQueryClient()
  const navigate = useNavigate()
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const [draft, setDraft] = useState('')
  const { text, count, error, valid } = validateDraft(draft)
  const mutation = useMutation({
    mutationKey: ['createPost'],
    mutationFn: createPost,
    networkMode: 'always',
    retry: false,
    onSuccess: async (post) => {
      await publishToFeeds(client, post)
      setDraft('')
      dialog.current?.close()
      navigate('/')
      window.scrollTo(0, 0)
    },
  })
  const busy = mutation.isPending
  const failure =
    mutation.error instanceof ApiError && mutation.error.status === 429
      ? 'The shared profile reached its posting limit. Try again later.'
      : 'Couldn’t confirm your post. Check Home before trying again.'

  return (
    <>
      <button
        className={styles.compose}
        aria-haspopup="dialog"
        onClick={() => {
          dialog.current?.showModal()
          input.current?.focus()
        }}
      >
        Post
      </button>
      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby="compose-title"
        onCancel={(event) => {
          if (busy) event.preventDefault()
        }}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (valid && !busy && !client.isMutating({ mutationKey: ['createPost'] }))
              mutation.mutate(text)
          }}
        >
          <header>
            <h2 id="compose-title">New post</h2>
            <button
              type="button"
              aria-label="Close composer"
              disabled={busy}
              onClick={() => dialog.current?.close()}
            >
              <X aria-hidden />
            </button>
          </header>
          <p>
            Posting as{' '}
            <strong>
              {profile.displayName} (@{profile.username})
            </strong>
          </p>
          <textarea
            ref={input}
            rows={5}
            aria-label="Post text"
            aria-describedby="post-count post-limit"
            placeholder="What’s happening in the flock?"
            readOnly={busy}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value)
              if (mutation.isError) mutation.reset()
            }}
          />
          <p id="post-limit">
            Everyone shares this profile and its limit of 5 posts per minute and 50 per day.
          </p>
          {(error || mutation.isError) && <p role="alert">{error ?? failure}</p>}
          <footer>
            <span id="post-count">
              {count}/{postLimit}
            </span>
            <button disabled={!valid || busy}>{busy ? 'Publishing…' : 'Publish'}</button>
          </footer>
        </form>
      </dialog>
    </>
  )
}
