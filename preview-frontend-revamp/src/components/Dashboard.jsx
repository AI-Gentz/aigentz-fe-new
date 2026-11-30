import { useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  CalendarDays,
  ChevronRight,
  FileText,
  LogOut,
  Sparkles,
  MessageSquare,
  TrendingUp,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import { analyticsAPI } from '../services/api'
import { formatShortDate } from '../utils/format'
import { usePageTitle } from '../hooks/usePageTitle'
import BrandLogo from './BrandLogo'
import RecommendationsPage from './RecommendationsPage'
import ExplorerPage from './ExplorerPage'
import HomeDashboard from './HomeDashboard'
import ReportsPage from './ReportsPage'
import './Dashboard.css'

function Shell({ view, children }) {
  const dataStatus = useQuery({
    queryKey: ['data-status'],
    queryFn: ({ signal }) => analyticsAPI.getDataStatus(signal),
    staleTime: 5 * 60 * 1000,
  })
  const lastSynced = dataStatus.data?.last_synced_date
  const syncedLabel = lastSynced
    ? `Data synced ${formatShortDate(lastSynced)}`
    : dataStatus.isLoading
      ? 'Checking data…'
      : 'Live data'
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const name = user?.name || user?.full_name || user?.email?.split('@')[0] || 'Zeeshan'
  const initials = name
    .split(/\s+/)
    .map((x) => x[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  return (
    <div className="asc-app">
      <a className="asc-skip" href="#main-content">
        Skip to content
      </a>
      <header className="asc-topbar">
        <div className="asc-topbar-start">
          <Link to="/dashboard" className="asc-brand" aria-label="AIGENTZ Dashboard">
            <BrandLogo className="asc-logo" />
          </Link>
          <div className="asc-breadcrumb">
            <span>Analytics</span>
            <ChevronRight size={13} />
            <strong>
              {view === 'home'
                ? 'Overview'
                : view === 'explorer'
                  ? 'Performance Explorer'
                  : view === 'recommendations'
                    ? 'Recommendations'
                    : 'Reports'}
            </strong>
          </div>
        </div>
        <div className="asc-topbar-tools">
          <Link to="/" className="asc-assistant">
            <MessageSquare size={15} />
            Chat
          </Link>
          <span className="asc-date">
            <CalendarDays size={15} />
            {syncedLabel}
          </span>
          <div className="asc-avatar" title={name}>
            <span>{initials}</span>
            <strong>{name}</strong>
          </div>
          <button
            className="asc-icon-button"
            aria-label="Log out"
            title="Log out"
            onClick={async () => {
              await logout()
              navigate('/login')
            }}
          >
            <LogOut size={17} />
          </button>
        </div>
      </header>
      <div className="asc-body">
        <aside className="asc-sidebar">
          <div className="asc-sidebar-label">WORKSPACE</div>
          <nav className="asc-side-nav" aria-label="Main navigation">
            <Link to="/dashboard" aria-current={view === 'home' ? 'page' : undefined}>
              <BarChart3 size={16} />
              Home
            </Link>
            <Link to="/dashboard/recommendations" aria-current={view === 'recommendations' ? 'page' : undefined}>
              <Sparkles size={16} />
              Recommendations <small>AI</small>
            </Link>
            <Link to="/dashboard/explorer" aria-current={view === 'explorer' ? 'page' : undefined}>
              <TrendingUp size={16} />
              Performance
            </Link>
            <Link to="/dashboard/executive-brief" aria-current={view === 'brief' ? 'page' : undefined}>
              <FileText size={16} />
              Reports
            </Link>
          </nav>
        </aside>
        <div className="asc-main">
          <main className="asc-content" id="main-content" tabIndex={-1}>
            {children}
          </main>
        </div>
      </div>
    </div>
  )
}

const PAGE_TITLES = { home: 'Overview', explorer: 'Performance', recommendations: 'Recommendations', brief: 'Reports' }

export default function Dashboard({ view = 'home' }) {
  usePageTitle(PAGE_TITLES[view])
  const location = useLocation()
  useEffect(() => {
    if (!['home', 'explorer'].includes(view) || !location.hash) return
    const id = window.setTimeout(() => document.getElementById(location.hash.slice(1))?.scrollIntoView(), 0)
    return () => window.clearTimeout(id)
  }, [location.hash, view])
  return (
    <Shell view={view}>
      {view === 'home' ? (
        <HomeDashboard />
      ) : view === 'explorer' ? (
        <ExplorerPage />
      ) : view === 'recommendations' ? (
        <RecommendationsPage />
      ) : (
        <ReportsPage />
      )}
    </Shell>
  )
}
