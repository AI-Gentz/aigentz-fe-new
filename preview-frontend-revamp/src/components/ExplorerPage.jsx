import { createElement, useState } from 'react'
import {
  BarChart3,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  MousePointerClick,
  Repeat2,
  Search,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react'
import { useAdPerformance, useAdSetPerformance, useCampaignPerformance } from '../hooks/useDashboardData'
import { formatCompact, formatMoney, formatNumber, formatPercent, formatRatio, withCurrency } from '../utils/format'
import './ExplorerPage.css'

const PERIODS = [7, 30, 90]
const PAGE_SIZE = 25
const YEAR = new Date().getFullYear()
const FREQUENCY_HIGH = 3
const ENTITY_TABS = [
  ['campaigns', 'Campaigns'],
  ['adsets', 'Ad Sets'],
  ['ads', 'Ads'],
]
const titleCase = (value) =>
  String(value || '')
    .replace(/^OUTCOME_/, '')
    .replaceAll('_', ' ')
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
const top = (rows, field, count = 5) =>
  [...rows]
    .filter((row) => Number(row[field]) > 0)
    .sort((a, b) => b[field] - a[field])
    .slice(0, count)
const sum = (rows, field) => rows.reduce((total, row) => total + (Number(row[field]) || 0), 0)

function VisualCard({ category, title, Icon, badge, children, footer, empty }) {
  return (
    <article className="explorer-visual-card">
      <div className="explorer-card-head">
        <div>
          <div className="explorer-card-category">
            {createElement(Icon, { size: 14 })}
            {category}
          </div>
          <h3>{title}</h3>
        </div>
        {badge && <span className="explorer-card-badge">{badge}</span>}
      </div>
      <div className="explorer-card-content">{empty ? <p className="explorer-no-results">{empty}</p> : children}</div>
      {!empty && <div className="explorer-card-footer">{footer}</div>}
    </article>
  )
}

function BarList({ rows, label, value, max, format, className = '', warn }) {
  return (
    <div className={`explorer-bar-list ${className}`}>
      {rows.map((row, index) => (
        <div key={row.id || index}>
          <div className="explorer-bar-label">
            <span title={row.name}>{label(row)}</span>
            <strong className={warn?.(row) ? 'high' : ''}>{format(row)}</strong>
          </div>
          <div className="explorer-bar-track">
            <i
              className={warn?.(row) ? 'warning' : index > 2 ? 'muted' : ''}
              style={{ width: `${Math.max(3, (value(row) / max) * 100)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

export default function ExplorerPage() {
  const [days, setDays] = useState(30)
  const [entity, setEntity] = useState('campaigns')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [selected, setSelected] = useState([])
  const [page, setPage] = useState(0)

  const campaignsQuery = useCampaignPerformance(days)
  const adSetsQuery = useAdSetPerformance(days)
  const adsQuery = useAdPerformance(days)
  const campaigns = campaignsQuery.data || []
  const adSets = adSetsQuery.data || []
  const ads = adsQuery.data || []
  const queries = { campaigns: campaignsQuery, adsets: adSetsQuery, ads: adsQuery }
  const entities = { campaigns, adsets: adSets, ads }
  const loading = campaignsQuery.isLoading

  // Portfolio figures used in the cards
  const totalSpend = sum(campaigns, 'spend')
  const blendedRoas = totalSpend ? sum(campaigns, 'revenue') / totalSpend : null
  const totalPurchases = sum(campaigns, 'purchases')
  const totalLinkClicks = sum(adSets, 'link_clicks')
  const adImpressions = sum(ads, 'impressions')
  const avgCtr = adImpressions ? (sum(ads, 'clicks') / adImpressions) * 100 : null
  const frequencyAds = top(ads, 'frequency')
  const avgFrequency = ads.length
    ? sum(
        ads.filter((ad) => ad.frequency > 0),
        'frequency',
      ) / Math.max(1, ads.filter((ad) => ad.frequency > 0).length)
    : null
  const reachRows = top(campaigns, 'reach')
  const purchaseRows = top(campaigns, 'purchases')
  const clickRows = top(adSets, 'link_clicks')
  const ctrRows = top(
    ads.filter((ad) => ad.impressions >= 1000),
    'ctr',
  )
  const roasRows = top(
    campaigns.filter((campaign) => campaign.spend > 0),
    'roas',
  )
  const emptyText = (query, list) =>
    query.isLoading
      ? 'Loading…'
      : query.isError
        ? 'Could not load this data.'
        : !list.length
          ? 'No activity in this period.'
          : null

  // Table
  const source = entities[entity]
  const query = search.trim().toLowerCase()
  const rows = source
    .filter(
      (row) =>
        `${row.name} ${row.campaign_name || ''} ${row.adset_name || ''}`.toLowerCase().includes(query) &&
        (status === 'all' ||
          (blendedRoas === null ? true : status === 'above' ? row.roas >= blendedRoas : row.roas < blendedRoas)),
    )
    .sort((a, b) => (b.spend || 0) - (a.spend || 0))
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount - 1)
  const pageRows = rows.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE)
  const allSelected = pageRows.length > 0 && pageRows.every((row) => selected.includes(row.id))

  const resetPaging = () => {
    setPage(0)
    setSelected([])
  }
  const toggleRow = (id) =>
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))
  const toggleAll = () =>
    setSelected((current) =>
      allSelected
        ? current.filter((id) => !pageRows.some((row) => row.id === id))
        : [...new Set([...current, ...pageRows.map((row) => row.id)])],
    )
  const exportCsv = () => {
    const fields = [
      'name',
      'campaign_name',
      'objective',
      'funnel_stage',
      'spend',
      'revenue',
      'purchases',
      'roas',
      'cpa',
      'ctr',
      'frequency',
      'assessment_summary',
    ]
    const exportRows = selected.length ? rows.filter((row) => selected.includes(row.id)) : rows
    const csv = [
      fields.join(','),
      ...exportRows.map((row) =>
        fields.map((field) => `"${String(row[field] ?? '').replaceAll('"', '""')}"`).join(','),
      ),
    ].join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `aigentz-${entity}-${days}d.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="asc-explorer">
      <div className="explorer-page-heading">
        <div>
          <div className="explorer-title-line">
            <h1>Performance</h1>
            <span>Entity diagnostics</span>
          </div>
          <p>Reach, engagement and commercial return across campaigns, ad sets and ads.</p>
        </div>
        <div className="explorer-page-controls">
          <span className="explorer-date-pills" role="group" aria-label="Period">
            {PERIODS.map((value) =>
              value === days ? (
                <strong key={value} aria-current="true">
                  {value}D
                </strong>
              ) : (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setDays(value)
                    resetPaging()
                  }}
                >
                  {value}D
                </button>
              ),
            )}
          </span>
          {/* Freshness lives in the top bar ("Data synced …"); here only show that a reload is running. */}
          {campaignsQuery.isFetching && (
            <span className="explorer-sync" role="status">
              <i />
              Updating…
            </span>
          )}
        </div>
      </div>

      <section className="explorer-table-section" id="campaigns" aria-label="Performance table">
        <div className="explorer-table-toolbar">
          <div className="explorer-tabs" role="tablist" aria-label="Entity types">
            {ENTITY_TABS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={entity === key}
                className={entity === key ? 'active' : ''}
                onClick={() => {
                  setEntity(key)
                  resetPaging()
                }}
              >
                {label} <b>{queries[key].isLoading ? '…' : entities[key].length}</b>
              </button>
            ))}
          </div>
          <div className="explorer-table-actions">
            <label className="explorer-search">
              <Search size={15} />
              <input
                type="search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value)
                  resetPaging()
                }}
                placeholder="Search by name…"
                aria-label="Search"
              />
            </label>
            <label className="explorer-status">
              ROAS:{' '}
              <select
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value)
                  resetPaging()
                }}
                aria-label="Filter by ROAS"
              >
                <option value="all">All</option>
                <option value="above">Above average</option>
                <option value="below">Below average</option>
              </select>
              <ChevronDown size={13} />
            </label>
            <button className="explorer-export" onClick={exportCsv} disabled={!rows.length}>
              <Download size={14} />
              {selected.length ? `Export ${selected.length} selected` : 'Export CSV'}
            </button>
          </div>
        </div>
        <div className="explorer-table-scroll">
          <table className="explorer-table">
            <thead>
              <tr>
                <th scope="col">
                  <input
                    type="checkbox"
                    aria-label="Select all rows on this page"
                    checked={allSelected}
                    onChange={toggleAll}
                  />
                </th>
                <th scope="col">Name</th>
                <th scope="col">{entity === 'campaigns' ? 'Objective' : 'Campaign'}</th>
                <th scope="col">Funnel stage</th>
                <th scope="col">{withCurrency('Spend')}</th>
                <th scope="col">{withCurrency('Revenue')}</th>
                <th scope="col">Purchases</th>
                <th scope="col">ROAS</th>
                <th scope="col">CPA</th>
                <th scope="col">CTR</th>
                <th scope="col">Assessment</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Select ${row.name}`}
                      checked={selected.includes(row.id)}
                      onChange={() => toggleRow(row.id)}
                    />
                  </td>
                  <th scope="row" title={row.name}>
                    <span className="explorer-campaign-dot" />
                    {row.name || row.id}
                  </th>
                  <td>{entity === 'campaigns' ? titleCase(row.objective) || '—' : row.campaign_name || '—'}</td>
                  <td>
                    <span className="explorer-stage">{titleCase(row.funnel_stage) || 'Unknown'}</span>
                  </td>
                  <td>{formatNumber(row.spend)}</td>
                  <td>{formatNumber(row.revenue)}</td>
                  <td>{formatNumber(row.purchases)}</td>
                  <td className="explorer-roas-value">{formatRatio(row.roas)}</td>
                  <td>{row.cpa != null ? formatMoney(row.cpa) : '—'}</td>
                  <td>{formatPercent(row.ctr, 2)}</td>
                  <td>
                    {row.assessment_summary ? (
                      <span className="explorer-assessment" title={row.assessment_summary}>
                        {row.action || row.assessment_summary.split(/[.:]/)[0]}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!pageRows.length && (
            <p className="explorer-no-results">
              {queries[entity].isLoading
                ? 'Loading…'
                : queries[entity].isError
                  ? 'This data could not be loaded.'
                  : source.length
                    ? 'Nothing matches your filters.'
                    : 'No activity in this period.'}
            </p>
          )}
        </div>
        <div className="explorer-table-footer">
          <span>
            {loading
              ? 'Loading…'
              : `Showing ${pageRows.length ? currentPage * PAGE_SIZE + 1 : 0}–${currentPage * PAGE_SIZE + pageRows.length} of ${rows.length}`}
          </span>
          <span className="explorer-pagination">
            <button
              type="button"
              aria-label="Previous page"
              onClick={() => setPage(currentPage - 1)}
              disabled={currentPage === 0}
            >
              <ChevronLeft size={14} />
            </button>
            {currentPage + 1} / {pageCount}
            <button
              type="button"
              aria-label="Next page"
              onClick={() => setPage(currentPage + 1)}
              disabled={currentPage >= pageCount - 1}
            >
              <ChevronRight size={14} />
            </button>
          </span>
        </div>
      </section>
      <section className="explorer-visual-section" aria-labelledby="explorer-visual-title">
        <div className="explorer-visual-heading">
          <span className="explorer-visual-icon">
            <BarChart3 size={18} />
          </span>
          <div>
            <div className="explorer-visual-title">
              <h2 id="explorer-visual-title">Performance Visuals</h2>
              <span>Last {days} days</span>
            </div>
            <p>Exposure, engagement and commercial return at a glance.</p>
          </div>
          {blendedRoas !== null && (
            <span className="explorer-benchmark">
              <i />
              Blended ROAS: {formatRatio(blendedRoas)}
            </span>
          )}
        </div>
        <div className="explorer-visual-grid">
          <VisualCard
            category="Visibility"
            title="Campaign Reach"
            Icon={Eye}
            badge="Top 5"
            empty={emptyText(campaignsQuery, reachRows)}
            footer={
              <>
                <span>
                  Combined reach: <strong>{formatCompact(sum(campaigns, 'reach'))}</strong>
                </span>
                <em>Sum across campaigns</em>
              </>
            }
          >
            <div
              className="explorer-reach-chart"
              role="img"
              aria-label={`Campaign reach: ${reachRows.map((row) => `${row.name} ${formatCompact(row.reach)}`).join(', ')}`}
            >
              {reachRows.map((row, index) => (
                <div className="explorer-reach-bar" key={row.id}>
                  <strong>{formatCompact(row.reach)}</strong>
                  <i
                    className={index > 2 ? 'muted' : ''}
                    style={{ height: `${Math.max(4, (row.reach / reachRows[0].reach) * 150)}px` }}
                  />
                  <span title={row.name}>{row.name.split(/[\s|–-]+/)[0]}</span>
                </div>
              ))}
            </div>
          </VisualCard>

          <VisualCard
            category="Visibility"
            title="Ad Frequency Exposure"
            Icon={Repeat2}
            badge="Ideal: 1.8x – 2.5x"
            empty={emptyText(adsQuery, frequencyAds)}
            footer={
              <>
                <span>
                  Average frequency: <strong>{avgFrequency ? `${avgFrequency.toFixed(1)}x` : '—'}</strong>
                </span>
                <em>
                  {frequencyAds.some((ad) => ad.frequency > FREQUENCY_HIGH)
                    ? 'Some ads are saturating'
                    : 'Healthy saturation'}
                </em>
              </>
            }
          >
            <BarList
              rows={frequencyAds}
              label={(row) => row.name}
              value={(row) => row.frequency}
              max={Math.max(FREQUENCY_HIGH + 1, frequencyAds[0]?.frequency || 0)}
              format={(row) => `${row.frequency.toFixed(1)}x${row.frequency > FREQUENCY_HIGH ? ' • High' : ''}`}
              warn={(row) => row.frequency > FREQUENCY_HIGH}
            />
          </VisualCard>

          <VisualCard
            category="Interest"
            title="Link Clicks by Ad Set"
            Icon={MousePointerClick}
            badge="Top 5 Ranked"
            empty={emptyText(adSetsQuery, clickRows)}
            footer={
              <>
                <span>
                  Total link clicks: <strong>{formatNumber(totalLinkClicks)}</strong>
                </span>
                <em>Cost/click: {totalLinkClicks ? formatMoney(sum(adSets, 'spend') / totalLinkClicks) : '—'}</em>
              </>
            }
          >
            <div className="explorer-ranked-list">
              {clickRows.map((row, index) => (
                <div key={row.id}>
                  <span className="explorer-rank">{index + 1}</span>
                  <span title={row.name}>{row.name}</span>
                  <strong>{formatNumber(row.link_clicks)}</strong>
                </div>
              ))}
            </div>
          </VisualCard>

          <VisualCard
            category="Interest"
            title="Ad Click-Through Rate"
            Icon={MousePointerClick}
            badge={avgCtr !== null ? `Avg: ${formatPercent(avgCtr)}` : null}
            empty={emptyText(adsQuery, ctrRows)}
            footer={
              <>
                <span>
                  Highest: <strong>{ctrRows[0] ? formatPercent(ctrRows[0].ctr, 2) : '—'}</strong>
                </span>
                <em>Ads with 1,000+ impressions</em>
              </>
            }
          >
            <BarList
              className="explorer-ctr-list"
              rows={ctrRows}
              label={(row) => row.name}
              value={(row) => row.ctr}
              max={ctrRows[0]?.ctr || 1}
              format={(row) => formatPercent(row.ctr, 2)}
            />
          </VisualCard>

          <VisualCard
            category="Results"
            title="Purchases by Campaign"
            Icon={ShoppingBag}
            badge="Volume Share"
            empty={emptyText(campaignsQuery, purchaseRows)}
            footer={
              <>
                <span>
                  Total purchases: <strong>{formatNumber(totalPurchases)}</strong>
                </span>
                <em>CPA avg: {totalPurchases ? formatMoney(totalSpend / totalPurchases) : '—'}</em>
              </>
            }
          >
            <BarList
              className="explorer-purchases-list"
              rows={purchaseRows}
              label={(row) => row.name}
              value={(row) => row.purchases}
              max={purchaseRows[0]?.purchases || 1}
              format={(row) => (
                <>
                  {formatNumber(row.purchases)}{' '}
                  <small>({Math.round((row.purchases / Math.max(1, totalPurchases)) * 100)}%)</small>
                </>
              )}
            />
          </VisualCard>

          <VisualCard
            category="Results"
            title="Return on Ad Spend"
            Icon={TrendingUp}
            badge="Top 5"
            empty={emptyText(campaignsQuery, roasRows)}
            footer={
              <>
                <span>
                  Portfolio blended ROAS: <strong>{formatRatio(blendedRoas)}</strong>
                </span>
                <em>Revenue ÷ spend</em>
              </>
            }
          >
            <div className="explorer-roas-list">
              {roasRows.map((row) => (
                <div key={row.id}>
                  <div>
                    <strong title={row.name}>{row.name}</strong>
                    <small>{titleCase(row.objective) || titleCase(row.funnel_stage)}</small>
                  </div>
                  <b>{formatRatio(row.roas)}</b>
                  <span>{blendedRoas !== null && row.roas >= blendedRoas ? 'Above avg' : 'Below avg'}</span>
                </div>
              ))}
            </div>
          </VisualCard>
        </div>
      </section>

      <footer className="explorer-footer">
        <span>© {YEAR} AIGENTZ</span>
        <span>Live account data</span>
      </footer>
    </div>
  )
}
