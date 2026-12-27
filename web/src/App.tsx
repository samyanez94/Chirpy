import { Bird, House, Search, UserRound } from 'lucide-react'
import { Link, NavLink, Route, Routes } from 'react-router'
import nest from '../../supabase/assets/posts/sparrow-nest-v1.jpg'
import pigeon from '../../supabase/assets/posts/pigeon-bagel-v1.jpg'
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
      <title>{name + " · Chirpy"}</title>
      <h1>{name}</h1>
      <section className={styles.panel}>{children}</section>
    </>
  )
}

export function App() {
  const [client] = useState(() => new QueryClient())
  return <QueryClientProvider client={client}><Shell /></QueryClientProvider>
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
      <header className={styles.brand}><Bird aria-hidden size={34} /> Chirpy</header>
      <nav aria-label="Primary">
        {tabs.map(({ path, label, icon: Icon }) => (
          <NavLink key={path} to={path} end>
            <Icon aria-hidden />{label}
          </NavLink>
        ))}
        {user && (
          <div className={styles.identity}>
            <img src={user.avatarURL ?? fallback} alt="" />
            <span>{user.displayName}<br />@{user.username}</span>
          </div>
        )}
      </nav>
      <main>
        <Routes>
          <Route path="/" element={
            <Page name="Home">
              <img src={nest} alt="A sparrow inspecting its nest" />
              <h2>Welcome to the flock</h2>
              <p>The feed is coming soon. For now, meet the bird everyone shares on Chirpy.</p>
              <Link to="/profile">View demo profile</Link>
            </Page>
          } />
          <Route path="/search" element={
            <Page name="Search">
              <img src={pigeon} alt="A pigeon with a bagel" />
              <h2>Looking for crumbs?</h2>
              <p>Search is coming soon. You’ll be able to find posts from across the flock.</p>
            </Page>
          } />
          <Route path="/profile" element={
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
                    {profile.error instanceof ApiError && profile.error.code === 'configuration_error'
                      ? 'The web server needs a Chirpy API URL and key.'
                      : 'Couldn’t load the shared profile.'}
                  </p>
                  <button onClick={() => profile.refetch()}>Try again</button>
                </>
              )}
            </Page>
          } />
          <Route path="*" element={
            <Page name="Page not found"><Link to="/">Back to Home</Link></Page>
          } />
        </Routes>
      </main>
    </div>
  )
}
