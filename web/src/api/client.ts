import { z } from 'zod'

const profile = z.object({
  id: z.string(),
  displayName: z.string(),
  username: z.string(),
  avatarURL: z.string().nullable(),
})

const post = z.object({
  id: z.string(),
  author: profile,
  text: z.string(),
  imageURL: z.string().nullable(),
  createdAt: z.iso.datetime({ offset: true }),
  isLiked: z.boolean(),
  likeCount: z.number().int(),
})

const feedPage = z.object({
  posts: z.array(post),
  nextCursor: z.string().nullable(),
  hasMore: z.boolean(),
})

export type Profile = z.infer<typeof profile>
export type FeedPage = z.infer<typeof feedPage>

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly requestID?: string

  constructor(status: number, code: string, message: string, requestID?: string) {
    super(message)
    this.status = status
    this.code = code
    this.requestID = requestID
  }
}

async function request<T>(
  path: string,
  schema: z.ZodType<T>,
  options: RequestInit = {},
  expectedStatus = 200,
): Promise<T> {
  const response = await fetch('/api/' + path, options)
  const data = response.status === 204 ? null : await response.json().catch(() => null)
  const requestID = response.headers.get('x-request-id') ?? undefined
  if (!response.ok) {
    const error = data?.error
    throw new ApiError(
      response.status,
      error?.code ?? 'request_failed',
      error?.message ?? 'Request failed.',
      error?.requestID ?? requestID,
    )
  }
  const result = schema.safeParse(data)
  if (response.status !== expectedStatus || !result.success) {
    throw new ApiError(
      response.status,
      'invalid_response',
      'Unexpected Chirpy response.',
      requestID,
    )
  }
  return result.data
}

export function getProfile(signal?: AbortSignal) {
  return request('profile', profile, { signal })
}

type FeedOptions = {
  cursor?: string | null
  profileId?: string
  limit?: number
  signal?: AbortSignal
}

export function getFeed({ cursor, profileId, limit = 20, signal }: FeedOptions = {}) {
  const params = new URLSearchParams({ limit: String(limit) })
  if (cursor != null) params.set('cursor', cursor)
  if (profileId) params.set('profile_id', profileId)
  return request('feed?' + params, feedPage, { signal })
}

export function searchPosts(
  query: string,
  { cursor, limit = 20, signal }: Omit<FeedOptions, 'profileId'> = {},
) {
  const params = new URLSearchParams({ q: query.trim(), limit: String(limit) })
  if (cursor != null) params.set('cursor', cursor)
  return request('search?' + params, feedPage, { signal })
}

export type Post = FeedPage['posts'][number]

export function setLike(postID: string, liked: boolean) {
  const update = z.object({
    postID: z.literal(postID),
    isLiked: z.boolean(),
    likeCount: z.number().int().nonnegative(),
  })
  return request('posts/' + encodeURIComponent(postID) + '/like', update, {
    method: liked ? 'POST' : 'DELETE',
  })
}

export function createPost(text: string) {
  return request(
    'posts',
    post,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    },
    201,
  )
}

export async function deletePost(postID: string) {
  try {
    await request('posts/' + encodeURIComponent(postID), z.null(), { method: 'DELETE' }, 204)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404 && error.code === 'post_not_found') return
    throw error
  }
}
