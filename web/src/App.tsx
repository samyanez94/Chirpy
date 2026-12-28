import { Bird, House, Search, UserRound } from 'lucide-react'
import { Link, NavLink, Route, Routes } from 'react-router'
import { Composer } from './features/composer/Composer'
import { Feed } from './features/feed/Feed'
import { SearchPage } from './features/search/SearchPage'
import { useState } from 'react'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { ApiError, getProfile } from './api/client'
import fallback from '../../supabase/assets/avatars/sparrow-v1.jpg'
import styles from './App.module.css'

const tabs = [
  { path: '/', label: 'Home', icon: House },
  { path: '/search', label: 'Search', icon: Search },
  { path: '/profile', label: 'Profile', icon: UserRound },
]

function Page({ name, children }: React.PropsWithChildren<{ name: string }>) {
  return (
    <>
      <title>{name + ' · Chirpy'}</title>
      <h1>{name}</h1>
      <section className={styles.panel}>{children}</section>
    </>
  )
}

export function App() {
  const [client] = useState(() => new QueryClient())
  return (
    <QueryClientProvider client={client}>
      <Shell />
    </QueryClientProvider>
  )
}

function Shell() {
  const profile = useQuery({
    queryKey: ['profile'],
    queryFn: ({ signal }) => getProfile(signal),
    retry: false,
    staleTime: 60_000,
  })
  const user = profile.data
  return (
    <div className={styles.shell}>
      <header className={styles.brand}>
        <Bird aria-hidden size={34} /> Chirpy
      </header>
      <nav aria-label="Primary">
        {tabs.map(({ path, label, icon: Icon }) => (
          <NavLink key={path} to={path} end>
            <Icon aria-hidden />
            {label}
          </NavLink>
        ))}
        {user && <Composer profile={user} />}
        {user && (
          <div className={styles.identity}>
            <img src={user.avatarURL ?? fallback} alt="" />
            <span>
              {user.displayName}
              <br />@{user.username}
            </span>
          </div>
        )}
      </nav>
      <main>
        <Routes>
          <Route
            path="/"
            element={
              <>
                <title>Home · Chirpy</title>
                <Feed />
              </>
            }
          />
          <Route path="/search" element={<SearchPage />} />
          <Route
            path="/profile"
            element={
              <>
                <Page name="Profile">
                  {user ? (
                    <>
                      <img className={styles.avatar} src={user.avatarURL ?? fallback} alt="" />
                      <h2>{user.displayName}</h2>
                      <span>@{user.username}</span>
                      <p>Everyone trying Chirpy shares this demo profile.</p>
                    </>
                  ) : profile.isPending ? (
                    <p role="status">Loading profile…</p>
                  ) : (
                    <>
                      <p role="alert">
                        {profile.error instanceof ApiError &&
                        profile.error.code === 'configuration_error'
                          ? 'The web server needs a Chirpy API URL and key.'
                          : 'Couldn’t load the shared profile.'}
                      </p>
                      <button onClick={() => profile.refetch()}>Try again</button>
                    </>
                  )}
                </Page>
                {user && <Feed profileId={user.id} />}
              </>
            }
          />
          <Route
            path="*"
            element={
              <Page name="Page not found">
                <Link to="/">Back to Home</Link>
              </Page>
            }
          />
        </Routes>
      </main>
    </div>
  )
}
