import { createContext, useContext, useEffect, useRef, useState } from 'react'
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  BarChart3,
  Bell,
  Check,
  ChevronDown,
  CircleHelp,
  Command,
  Eye,
  EyeOff,
  Globe2,
  Headphones,
  Languages,
  LayoutDashboard,
  LockKeyhole,
  Mail,
  LogOut,
  MicOff,
  Menu,
  Mic,
  MoreHorizontal,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  UserRound,
  X,
  Zap,
} from 'lucide-react'
import {
  BrowserRouter,
  Link,
  NavLink,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import { api, getApiErrorMessage } from './api'
import './LandingPage.css'

const navigation = [
  {
    label: 'WORKSPACE',
    links: [
      { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
      { label: 'Translation', to: '/translate', icon: Languages },
      { label: 'Voice assistant', to: '/voice', icon: Headphones },
      { label: 'NLP analysis', to: '/analysis', icon: Sparkles },
    ],
  },
  {
    label: 'MANAGE',
    links: [
      { label: 'Analytics', to: '/analytics', icon: BarChart3 },
      { label: 'Settings', to: '/settings', icon: Settings },
    ],
  },
]

const routeTitles = {
  '/dashboard': 'Dashboard',
  '/translate': 'Translation',
  '/voice': 'Voice assistant',
  '/analysis': 'NLP analysis',
  '/analytics': 'Analytics',
  '/settings': 'Settings',
}

const AuthContext = createContext(null)

function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthContext.')
  return context
}

function AuthProvider({ children }) {
  const [auth, setAuth] = useState({ status: 'loading', user: null, error: '' })

  useEffect(() => {
    let active = true
    const handleUnauthorized = () => {
      setAuth({ status: 'unauthenticated', user: null, error: '' })
    }
    window.addEventListener('linguistai:unauthorized', handleUnauthorized)
    api.getSession().then((session) => {
      if (active) setAuth({ status: 'authenticated', user: session, error: '' })
    }).catch((error) => {
      if (!active) return
      if (error.response?.status === 401) {
        setAuth({ status: 'unauthenticated', user: null, error: '' })
      } else {
        setAuth({ status: 'error', user: null, error: getApiErrorMessage(error) })
      }
    })
    return () => {
      active = false
      window.removeEventListener('linguistai:unauthorized', handleUnauthorized)
    }
  }, [])

  return <AuthContext.Provider value={{ auth, setAuth }}>{children}</AuthContext.Provider>
}

function RequireAuth({ children }) {
  const { auth } = useAuth()
  const location = useLocation()

  if (auth.status === 'loading') {
    return <main className="auth-loading" role="status">Checking your session…</main>
  }
  if (auth.status !== 'authenticated') {
    return <Navigate replace to="/login" state={{ from: location }} />
  }
  return children
}

function formatNumber(value) {
  return new Intl.NumberFormat().format(value)
}

function formatLatency(value) {
  return Number.isFinite(Number(value)) ? `${Number(value).toFixed(0)} ms` : '—'
}

function formatRelativeTime(value) {
  const timestamp = new Date(String(value).replace(' ', 'T')).getTime()
  if (!Number.isFinite(timestamp)) return value || '—'
  const elapsed = Math.max(0, Date.now() - timestamp)
  if (elapsed < 60000) return 'Just now'
  if (elapsed < 3600000) return `${Math.floor(elapsed / 60000)} min ago`
  if (elapsed < 86400000) return `${Math.floor(elapsed / 3600000)} hr ago`
  return `${Math.floor(elapsed / 86400000)} d ago`
}

function Brand({ compact = false }) {
  return (
    <Link className={`brand${compact ? ' brand-compact' : ''}`} to="/" aria-label="LinguistAI home">
      <span className="brand-mark"><Languages size={19} strokeWidth={2.2} /></span>
      <span className="brand-name">linguist<span>AI</span></span>
      {!compact && <span className="brand-edition">PRO</span>}
    </Link>
  )
}

function WelcomePage() {
  const { auth } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const items = document.querySelectorAll('.landing-reveal')
    if (!('IntersectionObserver' in window)) {
      items.forEach((item) => item.classList.add('is-visible'))
      return undefined
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible')
          observer.unobserve(entry.target)
        }
      })
    }, { threshold: 0.12, rootMargin: '0px 0px -32px 0px' })
    items.forEach((item) => observer.observe(item))
    return () => observer.disconnect()
  }, [])

  if (auth.status === 'authenticated') return <Navigate replace to="/dashboard" />

  const closeMenu = () => setMenuOpen(false)

  return (
    <main className="landing-page" id="home">
      <div className="landing-backdrop" aria-hidden="true">
        <span className="landing-blob landing-blob-blue" />
        <span className="landing-blob landing-blob-purple" />
        <span className="landing-grid" />
      </div>
      <header className="landing-header">
        <div className="landing-header-inner">
          <Brand />
          <button
            aria-controls="landing-navigation"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className={`landing-menu-button${menuOpen ? ' menu-open' : ''}`}
            onClick={() => setMenuOpen((open) => !open)}
            type="button"
          >
            <span /><span /><span />
          </button>
          <nav aria-label="Main navigation" className={`landing-nav${menuOpen ? ' landing-nav-open' : ''}`} id="landing-navigation">
            <a href="#home" onClick={closeMenu}>Home</a>
            <a href="#features" onClick={closeMenu}>Features</a>
            <a href="#about" onClick={closeMenu}>About</a>
            <a href="#contact" onClick={closeMenu}>Contact</a>
            <div className="landing-nav-actions">
              <Link className="landing-login-link" onClick={closeMenu} to="/login">Log in</Link>
              <Link className="landing-button landing-button-small" onClick={closeMenu} to="/register">Get started <ArrowRight size={15} /></Link>
            </div>
          </nav>
        </div>
      </header>

      <section aria-labelledby="landing-title" className="landing-hero">
        <div className="landing-hero-inner">
          <div className="landing-hero-copy">
            <span className="landing-eyebrow"><span className="landing-eyebrow-dot" /> YOUR AI LANGUAGE WORKSPACE</span>
            <h1 id="landing-title">Say it clearly.<br /><span>In every language.</span></h1>
            <p className="landing-hero-description">Translate with care, turn speech into text, and uncover meaning — all in one thoughtful workspace.</p>
            <div className="landing-hero-actions">
              <Link className="landing-button" to="/register">Create your account <ArrowRight size={16} /></Link>
              <Link className="landing-secondary-link" to="/login">I already have an account <ArrowRight size={15} /></Link>
            </div>
            <div className="landing-trust-line"><ShieldCheck size={15} /><span>Your workspace is protected by a secure, server-managed session.</span></div>
          </div>

          <div aria-label="Translation workspace preview" className="landing-visual">
            <div className="landing-visual-glow" />
            <span className="landing-float-label float-label-one"><Languages size={15} /> 11 target languages</span>
            <span className="landing-float-label float-label-two"><Sparkles size={15} /> Thoughtful by design</span>
            <div className="landing-translation-card">
              <div className="landing-card-topline">
                <span><span className="landing-card-icon"><Languages size={15} /></span> Translation workspace</span>
                <span className="landing-live-indicator"><i /> READY</span>
              </div>
              <div className="landing-language-pair">
                <span>English</span><ArrowRight size={15} /><span>Amharic</span>
              </div>
              <div className="landing-translation-sample">
                <span>YOUR MESSAGE</span><p>Hello</p>
              </div>
              <div className="landing-translation-result">
                <span>TRANSLATION</span><p lang="am">ሰላም</p><span className="landing-result-check"><Check size={13} /> Ready to review</span>
              </div>
              <div className="landing-card-bottom"><span><ShieldCheck size={13} /> Private workspace</span><span><Sparkles size={13} /> AI assisted</span></div>
            </div>
            <span aria-hidden="true" className="landing-orbit-dot orbit-dot-one" />
            <span aria-hidden="true" className="landing-orbit-dot orbit-dot-two" />
          </div>
        </div>
        <a aria-label="Explore platform features" className="landing-scroll-cue" href="#features"><span /> Scroll to explore</a>
      </section>

      <section aria-label="Platform highlights" className="landing-highlights">
        <div><span className="highlight-icon"><Globe2 size={18} /></span><span><strong>11 languages</strong><small>Choose a target language</small></span></div>
        <span className="landing-highlight-divider" />
        <div><span className="highlight-icon highlight-purple"><AudioLines size={18} /></span><span><strong>Voice to text</strong><small>Dictate in a supported browser</small></span></div>
        <span className="landing-highlight-divider" />
        <div><span className="highlight-icon highlight-cyan"><BarChart3 size={18} /></span><span><strong>Workspace insights</strong><small>Review usage and recent activity</small></span></div>
      </section>

      <section aria-labelledby="features-title" className="landing-section landing-features" id="features">
        <div className="landing-section-heading landing-reveal">
          <span className="landing-section-kicker">ONE SPACE, MANY WAYS TO COMMUNICATE</span>
          <h2 id="features-title">Language tools that work <span>better together.</span></h2>
          <p>Move from a first draft to a clearer understanding without losing your place.</p>
        </div>
        <div className="landing-feature-grid">
          <article className="landing-feature-card landing-reveal">
            <span className="landing-feature-icon feature-blue"><Languages size={21} /></span>
            <span className="landing-feature-index">01 / TRANSLATE</span>
            <h3>Translate with context</h3>
            <p>Translate text into 11 target languages, with prompts designed to preserve tone, meaning, and formatting.</p>
            <Link to="/register">Explore translation <ArrowRight size={14} /></Link>
          </article>
          <article className="landing-feature-card landing-reveal">
            <span className="landing-feature-icon feature-purple"><Mic size={21} /></span>
            <span className="landing-feature-index">02 / DICTATE</span>
            <h3>Speak, then shape your words</h3>
            <p>Use your browser’s speech recognition to create editable text, then send it to translation or analysis.</p>
            <Link to="/register">Discover voice tools <ArrowRight size={14} /></Link>
          </article>
          <article className="landing-feature-card landing-reveal">
            <span className="landing-feature-icon feature-cyan"><Sparkles size={21} /></span>
            <span className="landing-feature-index">03 / UNDERSTAND</span>
            <h3>See the ideas in your text</h3>
            <p>Explore summaries, sentiment, key topics, and tone with AI-generated text analysis.</p>
            <Link to="/register">Explore text analysis <ArrowRight size={14} /></Link>
          </article>
          <article className="landing-feature-card landing-reveal">
            <span className="landing-feature-icon feature-amber"><BarChart3 size={21} /></span>
            <span className="landing-feature-index">04 / REVIEW</span>
            <h3>Keep your activity in view</h3>
            <p>Check workspace request metrics, endpoint activity, and recent logs from your dashboard.</p>
            <Link to="/register">View your workspace <ArrowRight size={14} /></Link>
          </article>
        </div>
      </section>

      <section aria-labelledby="about-title" className="landing-section landing-about" id="about">
        <div className="landing-about-copy landing-reveal">
          <span className="landing-section-kicker">MADE FOR THE WAY YOU WORK</span>
          <h2 id="about-title">A little more clarity.<br /><span>At every step.</span></h2>
          <p>LinguistAI brings everyday language tasks into one focused space — so you can express an idea, refine it, and understand it with less friction.</p>
          <Link className="landing-text-link" to="/register">Find your flow <ArrowRight size={15} /></Link>
        </div>
        <div className="landing-benefit-list">
          <article className="landing-benefit landing-reveal"><span>01</span><div><h3>Start with the words you have</h3><p>Type a message or dictate it with your browser’s supported speech tools.</p></div><Languages size={19} /></article>
          <article className="landing-benefit landing-reveal"><span>02</span><div><h3>Move naturally between tools</h3><p>Take recognized text straight into translation or NLP analysis.</p></div><ArrowRight size={19} /></article>
          <article className="landing-benefit landing-reveal"><span>03</span><div><h3>Understand your activity</h3><p>Use workspace analytics and recent logs to see recorded API activity.</p></div><BarChart3 size={19} /></article>
        </div>
      </section>

      <section aria-labelledby="contact-title" className="landing-cta landing-reveal" id="contact">
        <div className="landing-cta-orb" aria-hidden="true" />
        <span className="landing-section-kicker">YOUR NEXT CONVERSATION STARTS HERE</span>
        <h2 id="contact-title">Ready to make every word count?</h2>
        <p>Create an account to explore your personal language workspace.</p>
        <div className="landing-cta-actions">
          <Link className="landing-button landing-button-light" to="/register">Create your account <ArrowRight size={16} /></Link>
          <Link className="landing-cta-login" to="/login">Log in to your workspace</Link>
        </div>
        <p className="landing-admin-note">Need help with access? Contact your workspace administrator.</p>
      </section>

      <footer className="landing-footer">
        <div className="landing-footer-main">
          <div className="landing-footer-brand"><Brand /><p>A thoughtful workspace for translation, voice dictation, and text insights.</p></div>
          <nav aria-label="Footer navigation" className="landing-footer-links">
            <a href="#home">Home</a><a href="#features">Features</a><a href="#about">About</a><a href="#contact">Contact</a>
          </nav>
          <div className="landing-footer-auth"><Link to="/login">Log in</Link><Link to="/register">Create account <ArrowUpRight size={14} /></Link></div>
        </div>
        <div className="landing-footer-bottom"><span>© 2026 LinguistAI Pro</span><span>Made for clearer communication.</span></div>
      </footer>
    </main>
  )
}

function Sidebar({ isOpen, onNavigate, onLogout, displayName }) {
  return (
    <>
      {isOpen && <button className="mobile-scrim" onClick={onNavigate} aria-label="Close navigation" />}
      <aside className={`sidebar${isOpen ? ' sidebar-open' : ''}`}>
        <div className="sidebar-brand">
          <Brand />
          <button className="icon-button sidebar-close" onClick={onNavigate} aria-label="Close navigation">
            <X size={18} />
          </button>
        </div>

        <button className="workspace-picker">
          <span className="workspace-avatar">L</span>
          <span className="workspace-copy">
            <span className="workspace-label">Workspace</span>
            <strong>Language Studio</strong>
          </span>
          <ChevronDown size={15} />
        </button>

        <nav className="side-nav" aria-label="Main navigation">
          {navigation.map((group) => (
            <div className="nav-group" key={group.label}>
              <p className="nav-label">{group.label}</p>
              {group.links.map(({ label, to, icon: Icon }) => (
                <NavLink
                  className={({ isActive }) => `nav-link${isActive ? ' nav-link-active' : ''}`}
                  end={to === '/'}
                  key={to}
                  onClick={onNavigate}
                  to={to}
                >
                  <Icon size={18} strokeWidth={1.8} />
                  <span>{label}</span>
                  {label === 'Translation' && <span className="nav-pill">AI</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <span className="help-icon"><CircleHelp size={17} /></span>
            <span><strong>Need a hand?</strong><small>Explore the help center</small></span>
            <ArrowUpRight size={14} />
          </div>
          <div className="profile-row">
            <div className="profile-avatar">{(displayName || 'user').slice(0, 2).toUpperCase()}</div>
            <div className="profile-copy"><strong>{displayName}</strong><small>Workspace member</small></div>
            <button className="icon-button" onClick={onLogout} aria-label="Sign out"><LogOut size={16} /></button>
          </div>
        </div>
      </aside>
    </>
  )
}

function Topbar({ title, onMenu, isApiOnline }) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button className="icon-button menu-button" onClick={onMenu} aria-label="Open navigation">
          <Menu size={20} />
        </button>
        <div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>{title}</strong></div>
      </div>
      <div className="topbar-actions">
        <button className="search-trigger" aria-label="Search">
          <Search size={16} /><span>Search anything...</span><kbd><Command size={11} /> K</kbd>
        </button>
        <span className="topbar-divider" />
        <button className="icon-button notification-button" aria-label="Notifications">
          <Bell size={18} /><i />
        </button>
        <span className={`api-health-indicator${isApiOnline ? ' api-health-online' : ''}`}><i />{isApiOnline ? 'API online' : 'API offline'}</span>
        <Link className="topbar-user" to="/settings" aria-label="Open settings">
          <span className="topbar-avatar">LS</span><ChevronDown size={14} />
        </Link>
      </div>
    </header>
  )
}

function WorkspaceLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const [health, setHealth] = useState(null)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { auth, setAuth } = useAuth()
  const title = routeTitles[pathname] || 'Workspace'
  const closeSidebar = () => setSidebarOpen(false)

  useEffect(() => {
    let active = true
    api.getHealth().then((data) => {
      if (active) setHealth(data)
    }).catch(() => {
      if (active) setHealth(null)
    })
    return () => { active = false }
  }, [])

  const handleLogout = async () => {
    setLogoutError('')
    try {
      await api.logout()
      setAuth({ status: 'unauthenticated', user: null, error: '' })
      navigate('/login', { replace: true })
    } catch (error) {
      setLogoutError(`Sign out failed: ${getApiErrorMessage(error)}`)
    }
  }

  return (
    <div className="app-shell">
      <Sidebar
        isOpen={sidebarOpen}
        onNavigate={closeSidebar}
        onLogout={handleLogout}
        displayName={auth.user?.full_name || auth.user?.username || ''}
      />
      <div className="main-column">
        <Topbar title={title} onMenu={() => setSidebarOpen(true)} isApiOnline={health?.status === 'Healthy'} />
        <main className="page-content">
          {logoutError && <p className="api-error" role="alert">{logoutError}</p>}
          <Outlet />
        </main>
        <footer className="app-footer">
          <span>© 2026 LinguistAI</span>
          <span className="footer-links"><a href="#privacy">Privacy</a><a href="#status">System status</a><span>Made for clear communication <span className="footer-heart">♥</span></span></span>
        </footer>
      </div>
    </div>
  )
}

function PageHeader({ eyebrow, title, description, children }) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="page-description">{description}</p>}
      </div>
      {children && <div className="heading-actions">{children}</div>}
    </div>
  )
}

function StatCard({ label, value, caption, icon: Icon, tone }) {
  return (
    <article className="stat-card">
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        <span className={`stat-icon ${tone}`}><Icon size={17} /></span>
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-foot"><span className="stat-caption">{caption}</span></div>
    </article>
  )
}

function DashboardPage() {
  const { auth } = useAuth()
  const [stats, setStats] = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([api.getStats(), api.getLogs(5)]).then(([statsData, logsData]) => {
      if (!active) return
      setStats(statsData)
      setHistory(logsData.history)
      setError('')
    }).catch((requestError) => {
      if (active) setError(getApiErrorMessage(requestError))
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])

  const totalRequests = stats?.total_requests ?? 0
  const statusDistribution = stats?.status_distribution || {}
  const successfulRequests = statusDistribution.SUCCESS || 0
  const successRate = totalRequests ? `${((successfulRequests / totalRequests) * 100).toFixed(1)}%` : '—'
  const endpointEntries = Object.entries(stats?.endpoint_distribution || {})
  const maxEndpointRequests = Math.max(1, ...endpointEntries.map(([, count]) => Number(count)))

  return (
    <>
      <PageHeader
        eyebrow="WORKSPACE OVERVIEW"
        title="Your workspace at a glance"
        description="A clear overview of your language workflows and recent activity."
      >
        <Link className="button button-primary" to="/translate"><Plus size={16} />New translation</Link>
      </PageHeader>
      <section className="welcome-banner">
        <div className="welcome-glow welcome-glow-one" />
        <div className="welcome-glow welcome-glow-two" />
        <div className="welcome-copy">
          <span className="banner-kicker"><Sparkles size={14} /> YOUR AI LANGUAGE WORKSPACE</span>
          <p className="welcome-user-name">Welcome back, {auth.user?.full_name || auth.user?.username}.</p>
          <h2>Every language.<br /><span>One thoughtful workspace.</span></h2>
          <p>Translate, understand, and communicate with confidence — all in one place.</p>
          <Link className="button button-light" to="/translate">Start translating <ArrowRight size={15} /></Link>
        </div>
        <div className="banner-art" aria-hidden="true">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" />
          <div className="orbit-core"><Globe2 size={54} strokeWidth={1.25} /></div>
          <span className="float-chip chip-en">EN</span><span className="float-chip chip-am">አማ</span>
          <span className="float-chip chip-fr">FR</span><span className="float-chip chip-es">ES</span>
          <span className="sparkle sparkle-a">✦</span><span className="sparkle sparkle-b">✧</span>
        </div>
      </section>

      <div className="section-title-row">
        <div><h2 className="section-title">Performance overview</h2><p className="section-subtitle">Live request metrics from your backend</p></div>
      </div>
      <section className="stats-grid">
        <StatCard label="Total requests" value={loading ? '…' : formatNumber(totalRequests)} caption="All recorded requests" icon={Activity} tone="tone-blue" />
        <StatCard label="Success rate" value={loading ? '…' : successRate} caption={`${formatNumber(successfulRequests)} successful`} icon={Check} tone="tone-cyan" />
        <StatCard label="Average latency" value={loading ? '…' : formatLatency(stats?.avg_latency_ms)} caption="Successful requests" icon={Zap} tone="tone-purple" />
        <StatCard label="Active endpoints" value={loading ? '…' : formatNumber(endpointEntries.length)} caption="Recorded API routes" icon={Globe2} tone="tone-amber" />
      </section>
      {error && <p className="api-error" role="alert">Could not load workspace metrics: {error}</p>}

      <section className="dashboard-lower">
        <article className="surface-card activity-chart-card">
          <div className="card-heading">
            <div><h3>Endpoint activity</h3><p>Recorded request distribution</p></div>
          </div>
          <div className="chart-summary"><strong>{loading ? '…' : formatNumber(totalRequests)}</strong><small>total requests</small></div>
          <div className="bar-chart" role="img" aria-label="Request distribution by endpoint">
            {endpointEntries.map(([endpoint, count]) => (
              <span className="bar" key={endpoint} title={`${endpoint}: ${count}`} style={{ height: `${Math.max(4, (Number(count) / maxEndpointRequests) * 100)}%` }} />
            ))}
          </div>
          <div className="chart-axis endpoint-axis">{endpointEntries.map(([endpoint]) => <span key={endpoint}>{endpoint}</span>)}</div>
          {!loading && !error && endpointEntries.length === 0 && <p className="empty-data">No endpoint activity recorded yet.</p>}
        </article>

        <article className="surface-card quick-tools-card">
          <div className="card-heading"><div><h3>Quick tools</h3><p>Pick up where you need to</p></div><span className="quick-tools-icon"><Zap size={16} /></span></div>
          <Link className="tool-row" to="/translate"><span className="tool-icon tool-blue"><Languages size={18} /></span><span className="tool-copy"><strong>Translate text</strong><small>Choose from 11 target languages</small></span><ArrowUpRight size={16} /></Link>
          <Link className="tool-row" to="/voice"><span className="tool-icon tool-purple"><AudioLines size={18} /></span><span className="tool-copy"><strong>Voice assistant</strong><small>Speak naturally, get more done</small></span><ArrowUpRight size={16} /></Link>
          <Link className="tool-row" to="/analysis"><span className="tool-icon tool-cyan"><Sparkles size={18} /></span><span className="tool-copy"><strong>Analyze a document</strong><small>Find meaning in your text</small></span><ArrowUpRight size={16} /></Link>
        </article>
      </section>

      <section className="surface-card recent-card">
        <div className="card-heading">
          <div><h3>Recent activity</h3><p>Latest API requests from your logs</p></div>
          <Link className="text-link" to="/analytics">View analytics <ArrowRight size={14} /></Link>
        </div>
        <div className="recent-list">
          {history.map((log) => <RecentRow key={log.id} log={log} />)}
          {!loading && !error && history.length === 0 && <p className="empty-data">No log records found.</p>}
          {loading && <p className="empty-data">Loading recent requests…</p>}
        </div>
      </section>
    </>
  )
}

function RecentRow({ log }) {
  const endpoint = log.endpoint || 'API request'
  const Icon = endpoint.includes('analyze') ? Sparkles : endpoint.includes('translate') ? Languages : Activity
  const status = log.status || 'UNKNOWN'

  return (
    <div className="recent-row">
      <span className="recent-icon"><Icon size={17} /></span>
      <div className="recent-copy"><strong>{endpoint}</strong><small>Request · {formatLatency(log.duration_ms)}</small></div>
      <span className={`status-tag${status === 'SUCCESS' ? '' : ' status-failed'}`}><span />{status === 'SUCCESS' ? 'Success' : status}</span>
      <span className="recent-time">{formatRelativeTime(log.timestamp)}</span>
    </div>
  )
}

function TranslatePage() {
  const location = useLocation()
  const [source, setSource] = useState(() => location.state?.draft || '')
  const [targetLanguage, setTargetLanguage] = useState('Amharic')
  const [translatedText, setTranslatedText] = useState(null)
  const [duration, setDuration] = useState(null)
  const [copyMessage, setCopyMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const languages = ['English', 'Amharic', 'French', 'Spanish', 'Arabic', 'German', 'Chinese', 'Tigrinya', 'Oromo', 'Swahili', 'Italian']

  const submit = async (event) => {
    event.preventDefault()
    if (!source.trim()) {
      setError('Enter text above to translate.')
      return
    }

    setLoading(true)
    setError('')
    setTranslatedText(null)
    setDuration(null)
    try {
      const result = await api.translate({ content: source, target_lang: targetLanguage })
      setTranslatedText(result.result)
      setDuration(result.duration_ms)
    } catch (requestError) {
      setError(getApiErrorMessage(requestError))
    } finally {
      setLoading(false)
    }
  }

  const copyResult = async () => {
    if (translatedText === null) return
    try {
      await navigator.clipboard.writeText(translatedText)
      setCopyMessage('Copied')
    } catch {
      setCopyMessage('Clipboard access is unavailable.')
    }
  }

  return (
    <>
      <PageHeader eyebrow="LANGUAGE TOOLS" title="Smart translation" description="Translate with nuance, while keeping your original meaning intact." />
      <form className="translate-workspace" onSubmit={submit}>
        <section className="surface-card editor-card">
          <div className="editor-toolbar">
            <span className="language-detect"><Globe2 size={15} />Auto-detect source</span>
            <label className="language-select"><span className="sr-only">Target language</span><select value={targetLanguage} onChange={(event) => { setTargetLanguage(event.target.value); setTranslatedText(null); setDuration(null) }}>{languages.map((language) => <option key={language}>{language}</option>)}</select><ChevronDown size={15} /></label>
            <span className="editor-spacer" /><span className="model-badge"><Sparkles size={13} /> AI assisted</span>
          </div>
          <div className="translation-columns">
            <div className="translation-pane">
              <div className="pane-label"><span>Original text</span><span className="muted-label">Automatically detected</span></div>
              <textarea aria-label="Text to translate" maxLength={5000} onChange={(event) => { setSource(event.target.value); setError(''); setTranslatedText(null); setDuration(null) }} placeholder="Write or paste the text you want to translate..." value={source} />
              <div className="pane-footer"><span>{source.length} / 5,000 characters</span><button className="small-action" onClick={() => { setSource(''); setError(''); setTranslatedText(null); setCopyMessage('') }} type="button">Clear text</button></div>
            </div>
            <div className="translation-pane output-pane">
              <div className="pane-label"><span>Your translation</span><span className="output-language">{targetLanguage}</span></div>
              {loading ? <div className="translation-empty"><span className="empty-icon"><Sparkles size={22} /></span><strong>Translating…</strong><p>Your request is being processed by the backend.</p></div>
                : translatedText !== null ? <div className="translation-result">{translatedText}</div>
                  : <div className="translation-empty"><span className="empty-icon"><Languages size={22} /></span><strong>Your translation will appear here</strong><p>Enter text and choose a target language to get started.</p></div>}
              <div className="pane-footer"><span>{duration === null ? (copyMessage || 'Ready when you are') : `Completed in ${formatLatency(duration)}`}</span><span className="output-tools"><button className="small-action" onClick={copyResult} type="button" disabled={translatedText === null}>Copy</button><button className="small-action" type="button" disabled>Listen</button></span></div>
            </div>
          </div>
          <div className="translate-actions">
            <span className="privacy-hint"><ShieldCheck size={15} /> Protected by your signed-in session</span>
            <button className="button button-primary" type="submit" disabled={loading || !source.trim()}><Sparkles size={16} />{loading ? 'Translating…' : 'Translate text'} <ArrowRight size={15} /></button>
          </div>
          {error && <p className="form-notice form-error" role="alert">{error}</p>}
        </section>
        <aside className="surface-card translation-tips">
          <span className="tips-icon"><Sparkles size={18} /></span>
          <h3>Translation tips</h3>
          <p>A little context can help preserve your intended tone and meaning.</p>
          <ul><li>Include complete sentences for better context.</li><li>Keep names and specialist terms clear.</li><li>Review important translations before sharing.</li></ul>
          <div className="tips-footer"><ShieldCheck size={14} />Built for thoughtful communication</div>
        </aside>
      </form>
    </>
  )
}

function VoicePage() {
  const [transcription, setTranscription] = useState('')
  const [interimTranscript, setInterimTranscript] = useState('')
  const [language, setLanguage] = useState('en-US')
  const [recording, setRecording] = useState(false)
  const [permission, setPermission] = useState('unknown')
  const [error, setError] = useState('')
  const recognitionRef = useRef(null)
  const navigate = useNavigate()
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
  const recognitionSupported = typeof SpeechRecognition === 'function'
  const secureContext = window.isSecureContext
  const languageOptions = [
    { code: 'en-US', label: 'English (US)' },
    { code: 'en-GB', label: 'English (UK)' },
    { code: 'am-ET', label: 'Amharic' },
    { code: 'fr-FR', label: 'French' },
    { code: 'es-ES', label: 'Spanish' },
    { code: 'ar-SA', label: 'Arabic' },
    { code: 'de-DE', label: 'German' },
    { code: 'zh-CN', label: 'Chinese (Simplified)' },
    { code: 'ti-ET', label: 'Tigrinya' },
    { code: 'om-ET', label: 'Oromo' },
    { code: 'sw-KE', label: 'Swahili' },
    { code: 'it-IT', label: 'Italian' },
  ]

  useEffect(() => () => recognitionRef.current?.abort(), [])

  const stopRecording = () => {
    recognitionRef.current?.stop()
  }

  const startRecording = async () => {
    setError('')
    if (!recognitionSupported) {
      setError('Speech recognition is not supported in this browser. Try a current version of Chrome or Edge.')
      return
    }
    if (!secureContext) {
      setError('Microphone access requires a secure context (HTTPS or localhost).')
      return
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('This browser does not provide microphone permission controls.')
      return
    }

    setPermission('requesting')
    let stream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      setPermission('granted')
    } catch (permissionError) {
      setPermission(permissionError.name === 'NotAllowedError' ? 'denied' : 'error')
      if (permissionError.name === 'NotAllowedError' || permissionError.name === 'PermissionDeniedError') {
        setError('Microphone access was denied. Allow microphone access in your browser settings, then try again.')
      } else if (permissionError.name === 'NotFoundError' || permissionError.name === 'DevicesNotFoundError') {
        setError('No microphone was found. Connect a microphone and try again.')
      } else {
        setError(`Could not access the microphone: ${permissionError.message || 'Unknown device error.'}`)
      }
      return
    } finally {
      stream?.getTracks().forEach((track) => track.stop())
    }

    let recognition
    try {
      recognition = new SpeechRecognition()
    } catch (recognitionError) {
      setError(`Could not initialize speech recognition: ${recognitionError.message}`)
      return
    }
    const baseText = transcription.trim()
    recognition.lang = language
    recognition.continuous = true
    recognition.interimResults = true
    recognition.maxAlternatives = 1
    recognition.onstart = () => {
      recognitionRef.current = recognition
      setRecording(true)
      setInterimTranscript('')
    }
    recognition.onresult = (event) => {
      let finalText = ''
      let interimText = ''
      for (let index = 0; index < event.results.length; index += 1) {
        const result = event.results[index]
        if (result.isFinal) finalText += result[0].transcript
        else interimText += result[0].transcript
      }
      const trimmedFinal = finalText.trim()
      setTranscription([baseText, trimmedFinal].filter(Boolean).join(' '))
      setInterimTranscript(interimText.trim())
    }
    recognition.onerror = (event) => {
      const messages = {
        'not-allowed': 'Microphone access was denied by the browser.',
        'service-not-allowed': 'The browser speech recognition service is not permitted.',
        'audio-capture': 'The browser could not capture audio from the microphone.',
        'no-speech': 'No speech was detected. Try speaking closer to the microphone.',
        network: 'The browser speech recognition service could not be reached.',
        'language-not-supported': 'The selected recognition language is not supported by this browser.',
      }
      setError(messages[event.error] || `Speech recognition failed: ${event.error}.`)
      setRecording(false)
      setInterimTranscript('')
    }
    recognition.onend = () => {
      setRecording(false)
      setInterimTranscript('')
      if (recognitionRef.current === recognition) recognitionRef.current = null
    }
    recognitionRef.current = recognition
    try {
      recognition.start()
    } catch (recognitionError) {
      recognitionRef.current = null
      setRecording(false)
      setError(`Could not start speech recognition: ${recognitionError.message}`)
    }
  }

  return (
    <>
      <PageHeader eyebrow="SPEECH & DICTATION" title="Voice assistant" description="A hands-free way to capture the words you want to work with." />
      <div className="voice-layout">
        <section className="surface-card voice-main-card">
          <div className="voice-intro"><span className="voice-orb"><AudioLines size={27} /></span><div><h2>Speak your mind</h2><p>Record speech and turn it into editable text.</p></div></div>
          <div className="recording-stage">
            <div className={`recording-rings${recording ? ' recording-active' : ''}`}><span /><span /><span /><div className="recording-mic">{recording ? <AudioLines size={26} /> : <Mic size={26} />}</div></div>
            <h3>{recording ? 'Listening…' : permission === 'granted' ? 'Ready to listen' : 'Ready when you are'}</h3>
            <p>{recording ? 'Speak clearly. Your words will appear as they are recognized.' : recognitionSupported ? 'Start recording, speak naturally, then stop to review your transcript.' : 'Your browser does not support the Web Speech recognition API.'}</p>
            {recognitionSupported
              ? <button className={`button ${recording ? 'button-secondary' : 'button-primary'}`} type="button" onClick={recording ? stopRecording : startRecording} disabled={permission === 'requesting'}>
                  {recording ? <><MicOff size={16} />Stop recording</> : <><Mic size={16} />{permission === 'requesting' ? 'Requesting microphone…' : 'Start recording'}</>}
                </button>
              : <span className="unsupported-badge"><MicOff size={14} />Speech recognition unavailable</span>}
            <small className="permission-note"><LockKeyhole size={13} />{permission === 'granted' ? 'Microphone permission granted' : permission === 'denied' ? 'Microphone permission denied' : permission === 'requesting' ? 'Waiting for microphone permission…' : 'Your browser will ask for microphone permission'}</small>
            {error && <p className="voice-error" role="alert">{error}</p>}
          </div>
          <div className="voice-options">
            <label className="voice-language-option"><span className="option-icon"><Globe2 size={16} /></span><span><strong>Recognition language</strong><select aria-label="Recognition language" disabled={recording} onChange={(event) => setLanguage(event.target.value)} value={language}>{languageOptions.map((option) => <option key={option.code} value={option.code}>{option.label}</option>)}</select></span><ChevronDown size={15} /></label>
            <div><span className="option-icon"><ShieldCheck size={16} /></span><span><strong>Audio handling</strong><small>Browser speech service</small></span></div>
          </div>
        </section>
        <section className="surface-card transcript-card">
          <div className="card-heading"><div><h3>Your transcription</h3><p>Edit recognized text before using it</p></div><span className={`draft-label${recording ? ' listening-label' : ''}`}>{recording ? 'LISTENING' : 'EDITABLE'}</span></div>
          <textarea aria-label="Editable transcription" disabled={recording} onChange={(event) => setTranscription(event.target.value)} placeholder="Your recognized speech will appear here. Review and edit it before continuing." value={transcription} />
          {interimTranscript && <p className="interim-transcript" aria-live="polite">Recognizing: {interimTranscript}</p>}
          <div className="transcript-footer"><span>{transcription.length} characters</span><div><button className="small-action" onClick={() => setTranscription('')} type="button" disabled={!transcription || recording}>Clear</button><button className="button button-secondary button-small" disabled={!transcription.trim() || recording} onClick={() => navigate('/analysis', { state: { draft: transcription } })} type="button">Analyze <ArrowRight size={14} /></button><button className="button button-primary button-small" disabled={!transcription.trim() || recording} onClick={() => navigate('/translate', { state: { draft: transcription } })} type="button">Translate <ArrowRight size={14} /></button></div></div>
        </section>
      </div>
      <section className="surface-card privacy-callout"><span><ShieldCheck size={18} /></span><div><strong>Your voice, your control</strong><p>Audio is processed by your browser&apos;s speech recognition service and is not uploaded to this app&apos;s FastAPI backend. Browser provider policies may apply.</p></div></section>
    </>
  )
}

function AnalysisPage() {
  const location = useLocation()
  const [content, setContent] = useState(() => location.state?.draft || '')
  const [analysis, setAnalysis] = useState('')
  const [duration, setDuration] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    if (!content.trim()) {
      setError('Add some text to analyze.')
      return
    }

    setLoading(true)
    setError('')
    setAnalysis('')
    setDuration(null)
    try {
      const result = await api.analyze({ content })
      setAnalysis(result.analysis)
      setDuration(result.duration_ms)
    } catch (requestError) {
      setError(getApiErrorMessage(requestError))
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <PageHeader eyebrow="UNDERSTAND YOUR CONTENT" title="NLP analysis" description="Turn long-form text into a concise, structured set of insights." />
      <div className="analysis-layout">
        <form className="surface-card analysis-input-card" onSubmit={submit}>
          <div className="card-heading"><div><h3>Text to analyze</h3><p>Paste an article, review, or document excerpt.</p></div><span className="analysis-chip"><Sparkles size={13} />AI insights</span></div>
          <textarea aria-label="Text to analyze" maxLength={10000} onChange={(event) => { setContent(event.target.value); setError(''); setAnalysis('') }} placeholder="Paste or type your text here..." value={content} />
          <div className="analysis-form-footer"><span>{content.length} / 10,000 characters</span><button className="button button-primary" type="submit" disabled={loading || !content.trim()}><Sparkles size={16} />{loading ? 'Analyzing…' : 'Generate insights'}</button></div>
          {error && <p className="form-notice form-error" role="alert">{error}</p>}
        </form>
        <section className="surface-card insights-card">
          <div className="card-heading"><div><h3>Analysis results</h3><p>Insights will be organized here</p></div><span className="insight-result-icon"><Activity size={17} /></span></div>
          {loading
            ? <div className="insight-placeholder"><span><Sparkles size={21} /></span><strong>Analyzing your text…</strong><p>The backend is generating structured insights.</p></div>
            : analysis
              ? <div className="analysis-result"><pre>{analysis}</pre><span>Completed in {formatLatency(duration)}</span></div>
              : <div className="insight-placeholder"><span><Sparkles size={21} /></span><strong>Your insights, at a glance</strong><p>Summary, sentiment, key topics, and tone will appear after analysis.</p></div>}
        </section>
      </div>
      <div className="analysis-note"><ShieldCheck size={16} /><span>Review AI-generated insights with your own context before making decisions.</span></div>
    </>
  )
}

function AnalyticsPage() {
  const [stats, setStats] = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([api.getStats(), api.getLogs(15)]).then(([statsData, logsData]) => {
      if (!active) return
      setStats(statsData)
      setHistory(logsData.history)
      setError('')
    }).catch((requestError) => {
      if (active) setError(getApiErrorMessage(requestError))
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])

  const totalRequests = stats?.total_requests ?? 0
  const statusDistribution = stats?.status_distribution || {}
  const successfulRequests = statusDistribution.SUCCESS || 0
  const successRate = totalRequests ? `${((successfulRequests / totalRequests) * 100).toFixed(1)}%` : '—'
  const endpointEntries = Object.entries(stats?.endpoint_distribution || {}).sort((left, right) => Number(right[1]) - Number(left[1]))
  const maxEndpointRequests = Math.max(1, ...endpointEntries.map(([, count]) => Number(count)))

  return (
    <>
      <PageHeader eyebrow="WORKSPACE INSIGHTS" title="Analytics" description="Live usage data recorded by your backend." />
      <section className="analytics-stats stats-grid">
        <StatCard label="Total requests" value={loading ? '…' : formatNumber(totalRequests)} caption="All recorded requests" icon={Activity} tone="tone-blue" />
        <StatCard label="Success rate" value={loading ? '…' : successRate} caption={`${formatNumber(successfulRequests)} successful`} icon={Check} tone="tone-cyan" />
        <StatCard label="Average latency" value={loading ? '…' : formatLatency(stats?.avg_latency_ms)} caption="Successful requests" icon={Zap} tone="tone-purple" />
        <StatCard label="Active endpoints" value={loading ? '…' : formatNumber(endpointEntries.length)} caption="Recorded API routes" icon={Globe2} tone="tone-amber" />
      </section>
      {error && <p className="api-error" role="alert">Could not load analytics: {error}</p>}
      <section className="analytics-grid">
        <article className="surface-card analytics-chart-card">
          <div className="card-heading"><div><h3>Requests by endpoint</h3><p>Recorded distribution across backend routes</p></div><span className="chart-legend"><i />Requests</span></div>
          <div className="analytics-chart">
            <div className="analytics-bars">{endpointEntries.map(([endpoint, count]) => (
              <div className="analytics-bar-group" key={endpoint} title={`${endpoint}: ${count} requests`}>
                <span style={{ height: `${Math.max(4, (Number(count) / maxEndpointRequests) * 100)}%` }} />
                <small>{endpoint}</small>
              </div>
            ))}</div>
          </div>
          {!loading && !error && endpointEntries.length === 0 && <p className="empty-data">No endpoint activity recorded yet.</p>}
        </article>
        <article className="surface-card endpoint-card">
          <div className="card-heading"><div><h3>Top endpoints</h3><p>Requests by service</p></div><button className="icon-button subtle-icon" aria-label="More endpoint options"><MoreHorizontal size={19} /></button></div>
          <div className="endpoint-list">{endpointEntries.slice(0, 5).map(([endpoint, count], index) => (
            <div className="endpoint-row" key={endpoint}>
              <span className={`endpoint-rank rank-${index + 1}`}>{String(index + 1).padStart(2, '0')}</span>
              <span className="endpoint-name">{endpoint}</span>
              <strong>{formatNumber(count)}</strong>
              <small>{totalRequests ? `${((Number(count) / totalRequests) * 100).toFixed(1)}%` : '—'}</small>
            </div>
          ))}</div>
          {!loading && !error && endpointEntries.length === 0 && <p className="empty-data">No endpoint activity recorded yet.</p>}
          <Link className="text-link endpoint-link" to="/settings">View service settings <ArrowRight size={14} /></Link>
        </article>
      </section>
      <section className="surface-card recent-card">
        <div className="card-heading"><div><h3>Recent request logs</h3><p>Latest records from the system logs endpoint</p></div></div>
        <div className="recent-list">
          {history.map((log) => <RecentRow key={log.id} log={log} />)}
          {!loading && !error && history.length === 0 && <p className="empty-data">No log records found.</p>}
          {loading && <p className="empty-data">Loading request logs…</p>}
        </div>
      </section>
    </>
  )
}

function SettingsPage() {
  const [saved, setSaved] = useState(false)
  const [health, setHealth] = useState(null)
  const [connectionError, setConnectionError] = useState('')

  useEffect(() => {
    let active = true
    api.getHealth().then((result) => {
      if (active) {
        setHealth(result)
        setConnectionError('')
      }
    }).catch((error) => {
      if (active) setConnectionError(getApiErrorMessage(error))
    })
    return () => { active = false }
  }, [])

  return (
    <>
      <PageHeader eyebrow="PREFERENCES" title="Settings" description="Manage your workspace preferences and platform configuration." />
      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings sections">
          <a className="settings-nav-active" href="#general"><UserRound size={16} />General</a>
          <a href="#appearance"><Command size={16} />Appearance</a>
          <a href="#connections"><Globe2 size={16} />Connections</a>
          <a href="#security"><ShieldCheck size={16} />Security</a>
        </nav>
        <div className="settings-panels">
          <section className="surface-card settings-card" id="general">
            <div className="settings-section-heading"><div><h3>Workspace preferences</h3><p>Personalize how LinguistAI looks and feels.</p></div><span className="settings-section-icon"><Settings size={17} /></span></div>
            <div className="setting-row"><div><strong>Workspace name</strong><small>This name is visible to workspace members.</small></div><input aria-label="Workspace name" defaultValue="Language Studio" /></div>
            <div className="setting-row"><div><strong>Default language</strong><small>Used as the starting language in translation tools.</small></div><select aria-label="Default language" defaultValue="English"><option>English</option><option>Amharic</option><option>French</option><option>Spanish</option></select></div>
            <div className="setting-row"><div><strong>Color theme</strong><small>Choose your preferred workspace appearance.</small></div><span className="theme-choice"><i />Dark <Check size={14} /></span></div>
          </section>
          <section className="surface-card settings-card" id="connections">
            <div className="settings-section-heading"><div><h3>API connection</h3><p>Backend health and AI readiness.</p></div><span className={`connection-status${health?.status === 'Healthy' ? ' connection-online' : ''}`}><i />{health?.status === 'Healthy' ? 'Connected' : connectionError ? 'Unavailable' : 'Checking…'}</span></div>
            <div className="connection-placeholder"><span><Globe2 size={19} /></span><div><strong>{health?.status === 'Healthy' ? 'Backend is reachable' : connectionError ? 'Could not reach the backend' : 'Checking backend health…'}</strong><p>{health ? `AI engine: ${health.engine || 'Available'} · ${health.groq_configured ? `Model: ${health.active_model}` : 'AI provider key is not configured on the server.'}` : connectionError || 'Health status is being checked.'} Protected API access uses a server-managed session; the API secret is never sent to the browser.</p></div></div>
          </section>
          <section className="surface-card settings-card security-settings" id="security">
            <div className="settings-section-heading"><div><h3>Security & privacy</h3><p>Keep your account and data protected.</p></div><span className="settings-section-icon"><ShieldCheck size={17} /></span></div>
            <div className="security-row"><ShieldCheck size={16} /><span>Credentials are not embedded in this frontend preview.</span><span className="security-badge">SECURE BY DESIGN</span></div>
          </section>
          <div className="settings-save-row"><span>{saved ? 'Preview only — changes are not persisted.' : 'Changes are local to this preview.'}</span><button className="button button-primary button-small" onClick={() => setSaved(true)} type="button"><Check size={15} />Save preferences</button></div>
        </div>
      </div>
    </>
  )
}

function LoginPage() {
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const { auth, setAuth } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const session = await api.login({ identifier, password, remember_me: rememberMe })
      setAuth({ status: 'authenticated', user: session, error: '' })
      const from = location.state?.from?.pathname || '/dashboard'
      navigate(from, { replace: true })
    } catch (requestError) {
      setError(getApiErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  if (auth.status === 'authenticated') return <Navigate replace to={location.state?.from?.pathname || '/dashboard'} />

  return (
    <main className="login-page">
      <div className="login-top"><Brand /><Link className="login-back" to="/"><ArrowLeft size={15} />Back to welcome page</Link></div>
      <section className="login-card">
        <span className="login-icon"><LockKeyhole size={21} /></span>
        <p className="eyebrow">WELCOME TO LINGUISTAI</p>
        <h1>Sign in to your workspace</h1>
        <p className="login-description">Your language tools, all in one place.</p>
        {location.state?.registered && <p className="form-notice registration-success" role="status">Account created. Sign in with your new account.</p>}
        <form className="login-form" onSubmit={submit}>
          <label>Username or Email<input autoComplete="username" onChange={(event) => setIdentifier(event.target.value)} placeholder="Your username or email" required value={identifier} /></label>
          <label>Password
            <span className="password-input-wrap">
              <input autoComplete="current-password" onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" required type={showPassword ? 'text' : 'password'} value={password} />
              <button aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} className="password-visibility" onClick={() => setShowPassword((visible) => !visible)} type="button">
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </span>
          </label>
          <div className="login-options">
            <label className="remember-option"><input checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} type="checkbox" />Remember me</label>
            <Link className="auth-text-link" to="/forgot-password">Forgot password?</Link>
          </div>
          {auth.status === 'error' && <p className="form-notice form-error" role="alert">Could not verify session: {auth.error}</p>}
          <button className="button button-primary login-submit" disabled={submitting} type="submit">{submitting ? 'Signing in…' : 'Continue'} <ArrowRight size={16} /></button>
          {error && <p className="form-notice form-error" role="alert">{error}</p>}
        </form>
        <div className="login-divider"><span /> <small>SECURE WORKSPACE ACCESS</small> <span /></div>
        <p className="login-security"><ShieldCheck size={15} /> Protected by a server-managed, HttpOnly session.</p>
        <p className="auth-switch">New to LinguistAI? <Link to="/register">Create an account</Link></p>
      </section>
      <p className="login-terms">By continuing, you agree to our <a href="#terms">Terms of Service</a> and <a href="#privacy">Privacy Policy</a>.</p>
    </main>
  )
}

function RegisterPage() {
  const [fullName, setFullName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    if (password.length < 12 || password.length > 128) {
      setError('Your password must be between 12 and 128 characters.')
      return
    }

    setSubmitting(true)
    try {
      await api.register({ full_name: fullName, username, email, password })
      navigate('/login', { replace: true, state: { registered: true } })
    } catch (requestError) {
      setError(getApiErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="login-page">
      <div className="login-top">
        <Brand />
        <div className="auth-top-links">
          <Link className="login-back" to="/"><ArrowLeft size={15} />Back to welcome</Link>
          <Link className="login-back" to="/login">Sign in</Link>
        </div>
      </div>
      <section className="login-card auth-card-wide">
        <span className="login-icon"><UserRound size={21} /></span>
        <p className="eyebrow">JOIN LINGUISTAI</p>
        <h1>Create your account</h1>
        <p className="login-description">Set up your personal language workspace.</p>
        <form className="login-form" onSubmit={submit}>
          <label>Full Name<input autoComplete="name" maxLength={120} onChange={(event) => setFullName(event.target.value)} placeholder="Your full name" required value={fullName} /></label>
          <label>Username<input autoComplete="username" maxLength={30} minLength={3} onChange={(event) => setUsername(event.target.value)} pattern="(?:[A-Za-z0-9_.]|-)+" placeholder="3–30 letters, numbers, . _ or -" required value={username} /></label>
          <label>Email Address<input autoComplete="email" onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required type="email" value={email} /></label>
          <label>Password
            <span className="password-input-wrap">
              <input autoComplete="new-password" maxLength={128} minLength={12} onChange={(event) => setPassword(event.target.value)} placeholder="At least 12 characters" required type={showPassword ? 'text' : 'password'} value={password} />
              <button aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} className="password-visibility" onClick={() => setShowPassword((visible) => !visible)} type="button">
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </span>
          </label>
          <label>Confirm Password<input autoComplete="new-password" maxLength={128} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter your password again" required type={showPassword ? 'text' : 'password'} value={confirmPassword} /></label>
          <p className="password-hint">Use a unique password with at least 12 characters.</p>
          {error && <p className="form-notice form-error" role="alert">{error}</p>}
          <button className="button button-primary login-submit" disabled={submitting} type="submit">{submitting ? 'Creating account…' : 'Create Account'} <ArrowRight size={16} /></button>
        </form>
        <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>
      </section>
      <p className="login-terms">Your account is protected with secure password hashing and a server-managed session.</p>
    </main>
  )
}

function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [notice, setNotice] = useState('')

  const submit = (event) => {
    event.preventDefault()
    setNotice('Password reset email delivery is not configured. Please contact your workspace administrator.')
  }

  return (
    <main className="login-page">
      <div className="login-top"><Brand /><Link className="login-back" to="/"><ArrowLeft size={15} />Back to welcome page</Link></div>
      <section className="login-card">
        <span className="login-icon"><Mail size={21} /></span>
        <p className="eyebrow">ACCOUNT RECOVERY</p>
        <h1>Forgot your password?</h1>
        <p className="login-description">Enter your account email to see recovery instructions.</p>
        <form className="login-form" onSubmit={submit}>
          <label>Email Address<input autoComplete="email" onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required type="email" value={email} /></label>
          <button className="button button-primary login-submit" type="submit">Continue <ArrowRight size={16} /></button>
          {notice && <p className="form-notice" role="status">{notice}</p>}
        </form>
        <p className="auth-switch"><Link to="/register">Create an account</Link></p>
      </section>
      <p className="login-terms">Account recovery is managed by your workspace administrator.</p>
    </main>
  )
}

function AppRoutes() {
  return (
    <Routes>
      <Route element={<RequireAuth><WorkspaceLayout /></RequireAuth>}>
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="translate" element={<TranslatePage />} />
        <Route path="voice" element={<VoicePage />} />
        <Route path="analysis" element={<AnalysisPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      <Route path="/" element={<WelcomePage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="*" element={<Navigate replace to="/" />} />
    </Routes>
  )
}

function App() {
  return <BrowserRouter><AuthProvider><AppRoutes /></AuthProvider></BrowserRouter>
}

export default App
