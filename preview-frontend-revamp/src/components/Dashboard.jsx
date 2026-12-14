import { useEffect, useState } from 'react'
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
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import { analyticsAPI } from '../services/api'
import { getChosenAccountId, setActiveAccountId } from '../services/session'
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
      : 'Not synced yet'
  const queryClient = useQueryClient()
  // The dashboard reports on one Meta ad account; name it so the scope is always visible.
  const accounts = useQuery({
    queryKey: ['meta-accounts'],
    queryFn: async ({ signal }) => {
      const response = await analyticsAPI.getMcpAccounts(signal)
      const list = Array.isArray(response) ? response : response?.data || []
      // A stored account the user no longer has would be refused by the server: use their first one.
      const stored = getChosenAccountId()
      if (list.length && !list.some((account) => account.id === stored)) {
        setActiveAccountId(list[0].id)
        if (stored) queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] !== 'meta-accounts' })
      }
      return response
    },
    staleTime: 5 * 60 * 1000,
  })
  const accountList = Array.isArray(accounts.data) ? accounts.data : accounts.data?.data || []
  const [chosenId, setChosenId] = useState(() => getChosenAccountId())
  const activeAccount = accountList.find((account) => account.id === chosenId) || accountList[0]
  const accountLabel = activeAccount?.name || activeAccount?.id
  // Switching account reloads every dashboard query for the new account (the account list itself stays).
  const switchAccount = (accountId) => {
    setActiveAccountId(accountId)
    setChosenId(accountId)
    queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] !== 'meta-accounts' })
  }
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
      <div className="asc-topline">
        <Link to="/dashboard" className="asc-brand asc-brand-box" aria-label="AIGENTZ Dashboard">
          <BrandLogo className="asc-logo" variant="wordmark" />
        </Link>
        <header className="asc-topbar">
          <div className="asc-topbar-start">
            <div className="asc-breadcrumb">
              <span>Analytics</span>
              <ChevronRight size={13} />
              <strong>
                {view === 'home'
                  ? 'Overview'
                  : view === 'explorer'
                    ? 'Performance'
                    : view === 'recommendations'
                      ? 'Recommendations'
                      : 'Reports'}
              </strong>
            </div>
            {accountLabel && (
              <label className="asc-scope" title={`${accountLabel} · Meta`}>
                <i aria-hidden="true" />
                {accountList.length > 1 ? (
                  <select
                    className="asc-scope-name asc-scope-select"
                    value={activeAccount.id}
                    onChange={(event) => switchAccount(event.target.value)}
                    aria-label="Ad account"
                  >
                    {accountList.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.name || account.id}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="asc-scope-name">{accountLabel}</span>
                )}
                <span className="asc-scope-platform">· Meta</span>
              </label>
            )}
          </div>
          <div className="asc-topbar-tools">
            <Link to="/" className="asc-assistant">
              <MessageSquare size={15} aria-hidden="true" />
              <span className="asc-assistant-label">Chat</span>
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
      </div>
      <div className="asc-body">
        <aside className="asc-sidebar">
          <div className="asc-sidebar-label">WORKSPACE</div>
          <nav className="asc-side-nav" aria-label="Main navigation">
            <Link to="/dashboard" aria-current={view === 'home' ? 'page' : undefined}>
              <BarChart3 size={16} />
              Overview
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
