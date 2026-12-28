import {
  useMutation,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query'
import { deletePost, type FeedPage } from '../../api/client'

const removedKey = ['deletedPostIds']

// Keep deleted IDs for the session. A pending refresh can still return an older page.
export function withoutDeleted(client: QueryClient, page: FeedPage) {
  const removed = client.getQueryData<Set<string>>(removedKey)
  if (!removed) return page
  const posts = page.posts.filter((post) => !removed.has(post.id))
  return posts.length === page.posts.length ? page : { ...page, posts }
}

export function useDeletePost(postId: string, close: () => void) {
  const client = useQueryClient()
  const deletion = useMutation({
    mutationKey: ['post', postId, 'delete'],
    mutationFn: () => deletePost(postId),
    networkMode: 'always',
    retry: false,
    onSuccess: () => {
      client.setQueryDefaults(removedKey, { gcTime: Infinity })
      client.setQueryData<Set<string>>(removedKey, (ids) => new Set(ids).add(postId))
      client.setQueriesData<InfiniteData<FeedPage>>(
        {
          predicate: ({ queryKey }) => queryKey[0] === 'feed' || queryKey[0] === 'search',
        },
        (data) => {
          if (!data || !data.pages.some((page) => page.posts.some((post) => post.id === postId)))
            return
          return { ...data, pages: data.pages.map((page) => withoutDeleted(client, page)) }
        },
      )
    },
  })

  return {
    failed: deletion.isError,
    reset: deletion.reset,
    confirm() {
      if (!client.isMutating({ mutationKey: ['post', postId] })) {
        deletion.mutate(undefined, { onSuccess: close })
      }
    },
  }
}
