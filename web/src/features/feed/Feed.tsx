import { useInfiniteQuery } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import { ApiError, getFeed } from '../../api/client'
import { PostList } from './PostList'
import styles from './Feed.module.css'

export function Feed({ profileId }: { profileId?: string }) {
  const feed = useInfiniteQuery({
    queryKey: profileId ? ['feed', 'profile', profileId] : ['feed', 'home'],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => getFeed({ cursor: pageParam, profileId, signal }),
    getNextPageParam: (last, _pages, _param, cursors) =>
      last.hasMore && last.nextCursor && !cursors.includes(last.nextCursor)
        ? last.nextCursor : undefined,
    retry: false,
    staleTime: 60_000,
  })
  const posts = feed.data?.pages.flatMap(page => page.posts) ?? []
  const error = feed.error instanceof ApiError && feed.error.code === 'configuration_error'
    ? 'The web server needs a Chirpy API URL and key.'
    : feed.data ? 'Couldn’t refresh the feed.' : 'Couldn’t load the feed.'

  return (
    <>
      <div className={styles.heading}>
        {profileId ? <h2>Posts</h2> : <h1>Home</h1>}
        <button disabled={feed.isFetching} onClick={() => feed.refetch()}>
          <RefreshCw size={17} aria-hidden />
          {feed.isRefetching ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>
      {feed.isPending && <p role="status">Loading the feed…</p>}
      {feed.isError && !feed.isFetchNextPageError && (
        <div className={styles.notice} role="alert">
          {error}
          <button onClick={() => feed.refetch()}>Try again</button>
        </div>
      )}
      {feed.data && (
        <PostList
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
