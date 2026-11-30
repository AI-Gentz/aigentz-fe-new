import { createElement, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  BarChart3,
  Check,
  CreditCard,
  MousePointerClick,
  Palette,
  ShoppingCart,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  WandSparkles,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useExecutiveBrief } from '../hooks/useExecutiveBrief'
import { useAppliedRecommendations } from '../hooks/useAppliedRecommendations'
import { AI_RECOMMENDATIONS_APPLIED_LIMIT } from '../hooks/aiRecommendationsQueryUtils'
import {
  useAgeBreakdown,
  useCampaignPerformance,
  useDailyTrend,
  useHeaderMetrics,
  usePendingRecommendations,
  usePlatformBreakdown,
  useWeeklySummaryData,
} from '../hooks/useDashboardData'
import { normalizeAppliedRecommendation, shortTitle } from './recommendationsData'
import {
  formatChange,
  formatCompact,
  formatMoney,
  formatNumber,
  formatPercent,
  formatRatio,
  formatRelative,
  formatShortDate,
  greeting,
} from '../utils/format'
import './HomeDashboard.css'
import CountUp from './CountUp'

const PERIOD_DAYS = 30
const SUMMARY_DAYS = 7
const COLORS = ['#1b63b0', '#347dbf', '#66a3db', '#9cc5e9', '#d5e6f6']
const PLATFORM_NAMES = {
  facebook: 'Facebook',
  instagram: 'Instagram',
  audience_network: 'Audience Network',
  messenger: 'Messenger',
  threads: 'Threads',
}
const titleCase = (value) =>
  String(value || '')
    .replaceAll('_', ' ')
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase())

function MetricCard({ label, value, suffix, change, detail, Icon, loading }) {
  return (
    <article className={`home-metric${loading ? ' is-loading' : ''}`}>
      <div className="home-metric-head">
        <span>{label}</span>
        {createElement(Icon, { size: 17 })}
      </div>
      <div className="home-metric-value">
        <CountUp value={value} />
        {suffix && <small>{suffix}</small>}
      </div>
      <div className="home-metric-foot">
        <strong>{change}</strong>
        <span>{detail}</span>
      </div>
    </article>
  )
}

function PerformanceChart({ rows, loading, error }) {
  if (loading) return <p className="home-empty">Loading daily performance…</p>
  if (error) return <p className="home-empty">Daily performance could not be loaded.</p>
  if (rows.length < 2) return <p className="home-empty">Not enough daily data for this period yet.</p>
  const spend = rows.map((row) => Number(row.spend) || 0)
  const purchases = rows.map((row) => Number(row.purchases) || 0)
  const step = Math.max(1, 10 ** Math.floor(Math.log10(Math.max(...spend, 1))) / 2)
  const top = Math.ceil(Math.max(...spend, 1) / step) * step
  const purchaseTop = Math.max(...purchases, 1)
  const points = (values, max) =>
    values.map((value, index) => `${(index / (values.length - 1)) * 100},${100 - (value / max) * 100}`).join(' ')
  const ticks = [1, 0.75, 0.5, 0.25, 0].map((fraction) => formatCompact(top * fraction))
  const dateIndexes = [...new Set([0, 1, 2, 3, 4, 5].map((part) => Math.round((part / 5) * (rows.length - 1))))]
  return (
    <div
      className="home-chart"
      role="img"
      aria-label={`Daily spend from ${formatShortDate(rows[0].date)} to ${formatShortDate(rows.at(-1).date)}, peaking at ${formatMoney(Math.max(...spend))}`}
    >
      <div className="home-chart-axis">
        {ticks.map((tick, index) => (
          <span key={index}>{tick}</span>
        ))}
      </div>
      <div className="home-chart-plot">
        <div className="home-chart-grid" />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polygon points={`0,100 ${points(spend, top)} 100,100`} fill="rgba(52,125,191,.16)" />
          <polyline
            points={points(spend, top)}
            fill="none"
            stroke="#1b63b0"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
          <polyline
            points={points(purchases, purchaseTop)}
            fill="none"
            stroke="#66a3db"
            strokeWidth="1.5"
            strokeDasharray="4 3"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
      <div className="home-chart-dates">
        {dateIndexes.map((index) => (
          <span key={index}>{formatShortDate(rows[index].date)}</span>
        ))}
      </div>
    </div>
  )
}

const activityIcon = (category) =>
  /creative/i.test(category)
    ? Palette
    : /budget|bid/i.test(category)
      ? CreditCard
      : /audience/i.test(category)
        ? Users
        : TrendingUp

export default function HomeDashboard() {
  const { user } = useAuth()
  const firstName = (user?.name || user?.full_name || user?.email?.split('@')[0] || 'there').split(/\s+/)[0]
  const [showAllActivity, setShowAllActivity] = useState(false)

  const header = useHeaderMetrics(PERIOD_DAYS)
  const trend = useDailyTrend(PERIOD_DAYS)
  const platforms = usePlatformBreakdown(PERIOD_DAYS)
  const ages = useAgeBreakdown(PERIOD_DAYS)
  const campaigns = useCampaignPerformance(PERIOD_DAYS)
  const weekly = useWeeklySummaryData(SUMMARY_DAYS)
  const brief = useExecutiveBrief()
  const pending = usePendingRecommendations(PERIOD_DAYS)
  const applied = useAppliedRecommendations(AI_RECOMMENDATIONS_APPLIED_LIMIT)

  // Key metrics
  const m = header.data || {}
  const metricDetail = header.isError ? 'unavailable' : `vs. prev ${PERIOD_DAYS}d`
  const metrics = [
    {
      label: 'Total spend',
      value: formatMoney(m.spend?.value),
      change: formatChange(m.spend?.change_percentage),
      detail: metricDetail,
      Icon: CreditCard,
    },
    {
      label: 'Attributed revenue',
      value: formatMoney(m.revenue?.value),
      change: formatChange(m.revenue?.change_percentage),
      detail: metricDetail,
      Icon: BarChart3,
    },
    {
      label: 'Blended ROAS',
      value: formatRatio(m.roas?.value),
      suffix: m.roas?.target ? `tgt ${m.roas.target}` : null,
      change: formatChange(m.roas?.change_percentage),
      detail: metricDetail,
      Icon: Target,
    },
    {
      label: 'Avg CPA',
      value: formatMoney(m.cpa?.value),
      suffix: '/ purchase',
      change: formatChange(m.cpa?.change_percentage),
      detail: metricDetail,
      Icon: Users,
    },
    {
      label: 'Click-through',
      value: formatPercent(m.ctr?.value, 2),
      change: formatChange(m.ctr?.change_percentage),
      detail: metricDetail,
      Icon: MousePointerClick,
    },
    {
      label: 'Purchases',
      value: formatNumber(m.purchases?.value),
      change: formatChange(m.purchases?.change_percentage),
      detail: metricDetail,
      Icon: ShoppingCart,
    },
  ]

  // Spend by platform
  const platformRows = (platforms.data || []).filter((row) => Number(row.spend) > 0).sort((a, b) => b.spend - a.spend)
  const platformTotal = platformRows.reduce((sum, row) => sum + Number(row.spend), 0)
  const platformShares = [
    ...platformRows.slice(0, 4),
    ...(platformRows.length > 4
      ? [{ publisher_platform: 'other', spend: platformRows.slice(4).reduce((sum, row) => sum + Number(row.spend), 0) }]
      : []),
  ].map((row) => ({
    name: PLATFORM_NAMES[row.publisher_platform] || titleCase(row.publisher_platform || 'Other'),
    share: platformTotal ? Math.round((row.spend / platformTotal) * 100) : 0,
  }))
  let offset = 0
  const slices =
    platformShares
      .map((item, index) => {
        const slice = `${COLORS[index]} ${offset}% ${offset + item.share}%`
        offset += item.share
        return slice
      })
      .join(', ') || '#e2e8f0 0% 100%'

  // Audience (impressions by age)
  const ageRows = (ages.data || []).filter((row) => Number(row.impressions) > 0)
  const totalImpressions = ageRows.reduce((sum, row) => sum + Number(row.impressions), 0)
  const topAges = [...ageRows]
    .sort((a, b) => b.impressions - a.impressions)
    .slice(0, 4)
    .map((row) => [row.age, totalImpressions ? Math.round((row.impressions / totalImpressions) * 100) : 0])
  const topAgeShare = Math.max(1, ...topAges.map(([, share]) => share))

  // Campaigns
  const campaignRows = [...(campaigns.data || [])].sort((a, b) => (b.spend || 0) - (a.spend || 0))
  const totalSpend = campaignRows.reduce((sum, row) => sum + (Number(row.spend) || 0), 0)
  const totalRevenue = campaignRows.reduce((sum, row) => sum + (Number(row.revenue) || 0), 0)

  // AI summaries
  const summary = weekly.data || {}
  const briefData = brief.data || {}
  const changed = briefData.what_changed?.[0]
  const risk = briefData.risks?.[0]
  const scale = briefData.where_to_scale?.[0]
  const activity = (applied.data || []).map(normalizeAppliedRecommendation).filter(Boolean)
  const actions = pending.items.slice(0, 3)

  return (
    <div className="asc-home">
      <div className="home-greeting">
        <div>
          <div>
            <h1>
              {greeting()}, {firstName}
            </h1>
          </div>
          <p>Here’s how your Meta campaigns performed over the last {PERIOD_DAYS} days.</p>
        </div>
        <span className="home-feed-badge">
          Period: <strong>Last {PERIOD_DAYS} days</strong>
        </span>
      </div>

      <section className="home-hero">
        <div>
          <div className="home-hero-tags">
            <span>
              <Sparkles size={13} />
              AIGENTZ Marketing Assistant
            </span>
            <span>
              <span className="home-hero-dot" />
              {pending.isLoading
                ? 'Checking for actions…'
                : `${pending.items.length} ${pending.items.length === 1 ? 'action' : 'actions'} ready for review`}
            </span>
            {briefData.generated_at && <small>Brief updated {formatRelative(briefData.generated_at)}</small>}
          </div>
          <h2>
            {weekly.isLoading
              ? 'Preparing your performance summary…'
              : summary.headline || 'Your weekly performance summary is not available yet.'}
          </h2>
          {summary.primary_risk && <p>Primary risk: {summary.primary_risk}</p>}
        </div>
        <div className="home-hero-actions">
          <Link className="home-simulator-button" to="/">
            Ask AIGENTZ
          </Link>
          <Link to="/dashboard/recommendations">
            Review &amp; Apply Actions <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      <section className="home-metrics" aria-label="Key performance metrics" aria-busy={header.isLoading}>
        {metrics.map((metric) => (
          <MetricCard key={metric.label} {...metric} loading={header.isLoading} />
        ))}
      </section>

      <div className="home-chart-row" id="analytics">
        <section className="home-panel home-performance">
          <div className="home-panel-head">
            <div>
              <h2>Performance Overview</h2>
              <p>Daily media spend paired with purchases</p>
            </div>
            <div className="home-chart-legend">
              <span>
                <i />
                Spend (AED)
              </span>
              <span>
                <i />
                Purchases
              </span>
            </div>
          </div>
          <PerformanceChart rows={trend.data || []} loading={trend.isLoading} error={trend.isError} />
        </section>
        <section className="home-panel home-channel">
          <div className="home-panel-head">
            <h2>Spend by platform</h2>
          </div>
          {platforms.isLoading ? (
            <p className="home-empty">Loading platforms…</p>
          ) : !platformShares.length ? (
            <p className="home-empty">
              {platforms.isError ? 'Platform data could not be loaded.' : 'No platform spend in this period.'}
            </p>
          ) : (
            <>
              <div className="home-donut" style={{ background: `conic-gradient(${slices})` }}>
                <div>
                  <small>{platformShares[0].name}</small>
                  <strong>{platformShares[0].share}%</strong>
                </div>
              </div>
              <div className="home-channel-list">
                {platformShares.map((item, index) => (
                  <div key={item.name}>
                    <span>
                      <i style={{ background: COLORS[index] }} />
                      {item.name}
                    </span>
                    <strong>{item.share}%</strong>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      <section className="home-panel home-priority" id="priority-actions">
        <div className="home-section-head">
          <div className="home-heading-icon">
            <Sparkles size={18} />
          </div>
          <div>
            <h2>
              Priority Actions <span>{pending.items.length} pending</span>
            </h2>
            <p>Highest-priority AI recommendations waiting for your review</p>
          </div>
          <Link to="/dashboard/recommendations">
            View all recommendations <ArrowRight size={15} />
          </Link>
        </div>
        {pending.isLoading && !actions.length ? (
          <p className="home-empty">Loading recommendations…</p>
        ) : pending.isError ? (
          <p className="home-empty">Recommendations could not be loaded.</p>
        ) : !actions.length ? (
          <p className="home-empty">Nothing is waiting for review right now.</p>
        ) : (
          <div className="home-table-scroll">
            <table className="home-priority-table">
              <thead>
                <tr>
                  <th>Finding</th>
                  <th>Evidence</th>
                  <th>Expected impact</th>
                  <th>Confidence</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {actions.map((action) => {
                  const kind = action.priority === 'high' ? 'risk' : action.impact > 0 ? 'growth' : 'warning'
                  return (
                    <tr key={action.id || action.sourceKey}>
                      <td>
                        <div className="home-finding">
                          <span className={kind}>
                            {kind === 'growth' ? <TrendingUp size={16} /> : <Activity size={16} />}
                          </span>
                          <div>
                            <strong title={action.title}>{shortTitle(action.title)}</strong>
                            <small>
                              {action.category} · {action.priority} priority
                            </small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <strong>{action.insights[0] || '—'}</strong>
                      </td>
                      <td>
                        <span className="home-impact">
                          {action.impact !== null ? `+${formatMoney(action.impact)}` : '—'}
                        </span>
                      </td>
                      <td>
                        <strong>{action.confidence !== null ? `${action.confidence}%` : '—'}</strong>
                      </td>
                      <td>
                        <Link to="/dashboard/recommendations">Review</Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="home-insights-row">
        <section className="home-panel home-audience" id="audience">
          <div className="home-card-title">
            <h2>
              <Users size={18} />
              Audience Overview
            </h2>
            <span>Impressions</span>
          </div>
          <div className="home-audience-total">
            <strong>{ages.isLoading ? '—' : formatCompact(totalImpressions)}</strong>
            <small>Total impressions, last {PERIOD_DAYS} days</small>
          </div>
          <h3>Top age groups</h3>
          {topAges.length ? (
            <div className="home-demographics">
              {topAges.map(([age, share]) => (
                <div key={age}>
                  <span>{age}</span>
                  <i>
                    <b style={{ width: `${(share / topAgeShare) * 100}%` }} />
                  </i>
                  <strong>{share}%</strong>
                </div>
              ))}
            </div>
          ) : (
            <p className="home-empty">
              {ages.isLoading
                ? 'Loading audience…'
                : ages.isError
                  ? 'Audience data could not be loaded.'
                  : 'No audience data in this period.'}
            </p>
          )}
          <div className="home-card-foot">
            <span>Share of impressions by age</span>
            <Link to="/dashboard/explorer">
              Explore <ArrowRight size={14} />
            </Link>
          </div>
        </section>
        <section className="home-panel home-activity" id="activity">
          <div className="home-card-title">
            <div>
              <h2>
                <Activity size={18} />
                Recent Activity
              </h2>
              <p>Recommendations approved on this account</p>
            </div>
            {activity.length > 4 && (
              <button onClick={() => setShowAllActivity((value) => !value)}>
                {showAllActivity ? 'Show less' : 'View all'} <ArrowRight size={14} />
              </button>
            )}
          </div>
          {activity.length ? (
            <div className="home-activity-list">
              {(showAllActivity ? activity : activity.slice(0, 4)).map((item) => (
                <div key={item.id}>
                  <span>{createElement(activityIcon(item.category), { size: 15 })}</span>
                  <div>
                    <strong title={item.title}>{shortTitle(item.title)}</strong>
                    <small>
                      {item.category}
                      {item.executionStatus ? ` · ${item.executionStatus}` : ''}
                    </small>
                  </div>
                  <time dateTime={item.computedAt || undefined}>{formatRelative(item.computedAt)}</time>
                </div>
              ))}
            </div>
          ) : (
            <p className="home-empty">
              {applied.isLoading
                ? 'Loading activity…'
                : applied.isError
                  ? 'Activity could not be loaded.'
                  : 'No approved recommendations yet.'}
            </p>
          )}
          <div className="home-card-foot">
            <span>Approvals and executions</span>
            <Link to="/dashboard/recommendations">
              Manage <ArrowRight size={14} />
            </Link>
          </div>
        </section>
        <section className="home-panel home-weekly">
          <div className="home-card-title">
            <div>
              <h2>
                <WandSparkles size={18} />
                Weekly AI Summary
              </h2>
              <p>Last {SUMMARY_DAYS} days</p>
            </div>
          </div>
          {weekly.isLoading ? (
            <p className="home-empty">Loading summary…</p>
          ) : weekly.isError ? (
            <p className="home-empty">The weekly summary could not be loaded.</p>
          ) : (
            <ul>
              {summary.headline && (
                <li>
                  <Check size={14} />
                  <span>{summary.headline}</span>
                </li>
              )}
              <li>
                <Check size={14} />
                <span>
                  <strong>{formatNumber(summary.approved_actions ?? 0)}</strong> recommendations approved.
                </span>
              </li>
              <li>
                <Check size={14} />
                <span>
                  <strong>{formatMoney(summary.budget_shift ?? 0, summary.currency || 'AED')}</strong> of budget
                  reallocated.
                </span>
              </li>
              {summary.primary_risk && (
                <li>
                  <Check size={14} />
                  <span>Primary risk: {summary.primary_risk}</span>
                </li>
              )}
            </ul>
          )}
          <div className="home-card-foot">
            <span>Generated by AIGENTZ</span>
            <Link to="/dashboard/executive-brief">
              View full report <ArrowRight size={14} />
            </Link>
          </div>
        </section>
      </div>

      <section className="home-panel home-executive">
        <div className="home-section-head">
          <div className="home-heading-icon">
            <Sparkles size={19} />
          </div>
          <div>
            <h2>
              AI Executive Brief {briefData.days_analyzed ? <span>Last {briefData.days_analyzed} days</span> : null}
            </h2>
            <p>
              {briefData.generated_at
                ? `Generated ${formatRelative(briefData.generated_at)}`
                : brief.isLoading
                  ? 'Loading brief…'
                  : 'No brief generated yet'}
            </p>
          </div>
          <Link to="/dashboard/executive-brief" className="home-primary-link">
            View full brief <ArrowRight size={15} />
          </Link>
        </div>
        {summary.headline && (
          <div className="home-synthesis">
            <span>
              <TrendingUp size={15} />
              Core Synthesis
            </span>
            <strong>{summary.headline}</strong>
          </div>
        )}
        {changed || risk || scale ? (
          <div className="home-brief-grid">
            {changed && (
              <article>
                <div>
                  <span>↗ What Changed</span>
                  <b>
                    {changed.change_pct != null ? formatChange(changed.change_pct) : ''} {changed.metric || ''}
                  </b>
                </div>
                <h3>{changed.entity_name || changed.metric || 'Performance change'}</h3>
                <p>{changed.description}</p>
                <footer>
                  <span>{titleCase(changed.type)}</span>
                </footer>
              </article>
            )}
            {risk && (
              <article className="risk">
                <div>
                  <span>△ Urgent Risk</span>
                  <b>{titleCase(risk.severity || risk.type)}</b>
                </div>
                <h3>{risk.entity_name || titleCase(risk.type) || 'Risk'}</h3>
                <p>{risk.description}</p>
                <footer>
                  <span>{titleCase(risk.type)}</span>
                </footer>
              </article>
            )}
            {scale && (
              <article>
                <div>
                  <span>↗ Where to Scale</span>
                  <b>
                    {scale.expected_impact ||
                      (scale.revenue_lift_estimate != null ? `+${formatMoney(scale.revenue_lift_estimate)}` : '')}
                  </b>
                </div>
                <h3>{scale.entity_name || 'Scaling opportunity'}</h3>
                <p>{scale.description || scale.recommendation}</p>
                <footer>{scale.roas != null && <span>ROAS {formatRatio(scale.roas)}</span>}</footer>
              </article>
            )}
          </div>
        ) : (
          <p className="home-empty">
            {brief.isLoading
              ? 'Loading brief…'
              : brief.isError
                ? 'The executive brief could not be loaded.'
                : 'The executive brief has no findings yet.'}
          </p>
        )}
      </section>

      <section className="home-panel home-campaigns" id="campaigns">
        <div className="home-section-head">
          <BarChart3 size={18} />
          <h2>Campaign Performance</h2>
          <Link to="/dashboard/explorer">
            View all <ArrowRight size={14} />
          </Link>
        </div>
        {campaigns.isLoading ? (
          <p className="home-empty">Loading campaigns…</p>
        ) : !campaignRows.length ? (
          <p className="home-empty">
            {campaigns.isError ? 'Campaigns could not be loaded.' : 'No campaign activity in this period.'}
          </p>
        ) : (
          <>
            <div className="home-table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Campaign</th>
                    <th>Objective</th>
                    <th>Spend</th>
                    <th>Revenue</th>
                    <th>ROAS</th>
                    <th>CTR</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {campaignRows.slice(0, 5).map((campaign) => {
                    const status = String(
                      campaign.status || campaign.effective_status || (campaign.spend > 0 ? 'Active' : 'Inactive'),
                    )
                    return (
                      <tr key={campaign.id}>
                        <th scope="row" title={campaign.name}>
                          {campaign.name || campaign.id}
                        </th>
                        <td>{titleCase(campaign.objective?.replace(/^OUTCOME_/, '')) || '—'}</td>
                        <td>{formatMoney(campaign.spend)}</td>
                        <td>{formatMoney(campaign.revenue)}</td>
                        <td className="home-roas">{formatRatio(campaign.roas)}</td>
                        <td>{formatPercent(campaign.ctr, 2)}</td>
                        <td>
                          <span className={`home-status ${status.toLowerCase()}`}>
                            ● {titleCase(status.toLowerCase())}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className="home-campaign-footer">
              <span>
                Showing {Math.min(5, campaignRows.length)} of {campaignRows.length} campaigns by spend
              </span>
              <strong>Combined ROAS {totalSpend ? formatRatio(totalRevenue / totalSpend) : '—'}</strong>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
