import {
  skipToken,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import type { QueryClient } from '@tanstack/react-query'
import { setLike, type Post } from '../../api/client'

type ConfirmedLike = Pick<Post, 'likeCount' | 'isLiked'> & { version: number }
type Likes = { version: number; byId: Record<string, ConfirmedLike> }

const likesKey = ['confirmedLikes']
const empty: Likes = { version: 0, byId: {} }

export function likeVersion(client: QueryClient) {
  return client.getQueryData<Likes>(likesKey)?.version ?? 0
}

// A page started before confirmation may finish later, including during a multi-page refresh.
// Reads started after confirmation can reflect changes made on another device.
export function useConfirmedLikes() {
  const { data = empty } = useQuery<Likes>({
    queryKey: likesKey,
    queryFn: skipToken,
    gcTime: Infinity,
  })
  return data.byId
}

export function useLike(post: Post) {
  const client = useQueryClient()
  const mutationKey = ['post', post.id, 'like']
  const states = useMutationState({
    filters: { mutationKey: ['post', post.id] },
    select: (mutation) =>
      mutation.state.status === 'pending' || mutation.options.mutationKey?.[2] === 'like'
        ? mutation.state.status
        : undefined,
  })
  const status = states.at(-1)
  const mutation = useMutation({
    mutationKey,
    mutationFn: (liked: boolean) => setLike(post.id, liked),
    retry: false,
    onSuccess: ({ postID, isLiked, likeCount }) => {
      client.setQueryData<Likes>(likesKey, (current = empty) => {
        const version = current.version + 1
        return { version, byId: { ...current.byId, [postID]: { version, isLiked, likeCount } } }
      })
    },
  })

  return {
    pending: status === 'pending',
    failed: status === 'error',
    toggle() {
      if (!client.isMutating({ mutationKey: ['post', post.id] })) mutation.mutate(!post.isLiked)
    },
  }
}
