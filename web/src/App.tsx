import { Bird, House, Search, UserRound } from 'lucide-react'
import { Link, NavLink, Route, Routes } from 'react-router'
import nest from '../../supabase/assets/posts/sparrow-nest-v1.jpg'
import pigeon from '../../supabase/assets/posts/pigeon-bagel-v1.jpg'
import pip from '../../supabase/assets/avatars/sparrow-v1.jpg'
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
  return (
    <div className={styles.shell}>
      <header className={styles.brand}><Bird aria-hidden size={34} /> Chirpy</header>
      <nav aria-label="Primary">
        {tabs.map(({ path, label, icon: Icon }) => (
          <NavLink key={path} to={path} end>
            <Icon aria-hidden />{label}
          </NavLink>
        ))}
      </nav>
      <main>
        <Routes>
          <Route path="/" element={
            <Page name="Home">
              <img src={nest} alt="A sparrow inspecting its nest" />
              <h2>Welcome to the flock</h2>
              <p>The feed is coming soon. For now, meet Pip Sparrow, the bird everyone shares on Chirpy.</p>
              <Link to="/profile">Meet Pip</Link>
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
              <img className={styles.avatar} src={pip} alt="" />
              <h2>Pip Sparrow</h2>
              <span>@crumbclub</span>
              <p>Everyone trying Chirpy shares this demo profile. Pip’s posts will appear here.</p>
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
