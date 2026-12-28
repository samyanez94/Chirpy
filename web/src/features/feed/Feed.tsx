import { withoutDeleted } from './deletion'
import { likeVersion, useConfirmedLikes } from './likes'
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import { ApiError, getFeed, searchPosts } from '../../api/client'
import { PostList } from './PostList'
import styles from './Feed.module.css'

type FeedProps = { profileId?: string; query?: never } | { query: string; profileId?: never }

export function Feed({ profileId, query }: FeedProps) {
  const client = useQueryClient()
  const likes = useConfirmedLikes()
  const feed = useInfiniteQuery({
    queryKey: query
      ? ['search', query]
      : profileId
        ? ['feed', 'profile', profileId]
        : ['feed', 'home'],
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam, signal }) => {
      const version = likeVersion(client)
      const page = query
        ? await searchPosts(query, { cursor: pageParam, signal })
        : await getFeed({ cursor: pageParam, profileId, signal })
      return { ...withoutDeleted(client, page), version }
    },
    getNextPageParam: (last, _pages, _param, cursors) =>
      last.hasMore && last.nextCursor && !cursors.includes(last.nextCursor)
        ? last.nextCursor
        : undefined,
    retry: false,
    staleTime: 60_000,
  })
  const posts =
    feed.data?.pages.flatMap((page) =>
      withoutDeleted(client, page).posts.map((post) => {
        const update = likes[post.id]
        return update?.version > page.version
          ? { ...post, isLiked: update.isLiked, likeCount: update.likeCount }
          : post
      }),
    ) ?? []
  const error =
    feed.error instanceof ApiError && feed.error.code === 'configuration_error'
      ? 'The web server needs a Chirpy API URL and key.'
      : query
        ? 'Couldn’t load search results.'
        : feed.data
          ? 'Couldn’t refresh the feed.'
          : 'Couldn’t load the feed.'

  return (
    <>
      <div className={styles.heading}>
        {query ? <h2>Results</h2> : profileId ? <h2>Posts</h2> : <h1>Home</h1>}
        <button disabled={feed.isFetching} onClick={() => feed.refetch()}>
          <RefreshCw size={17} aria-hidden />
          {feed.isRefetching ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>
      {feed.isPending && <p role="status">{query ? 'Searching…' : 'Loading the feed…'}</p>}
      {feed.isError && !feed.isFetchNextPageError && (
        <div className={styles.notice} role="alert">
          {error}
          <button onClick={() => feed.refetch()}>Try again</button>
        </div>
      )}
      {feed.data && (
        <PostList
          emptyMessage={query ? 'No matching posts. Try another search.' : 'No posts yet.'}
          posts={posts}
          hasMore={feed.hasNextPage}
          busy={feed.isFetching}
          loadingMore={feed.isFetchingNextPage}
          failed={feed.isFetchNextPageError}
          autoLoad={!feed.isError}
          loadMore={() => feed.fetchNextPage({ cancelRefetch: false })}
        />
      )}
    </>
  )
}
