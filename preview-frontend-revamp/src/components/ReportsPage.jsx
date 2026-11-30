import { createElement, useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CalendarDays,
  ChevronDown,
  Download,
  FileText,
  LoaderCircle,
  Shield,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react'
import { useExecutiveBrief } from '../hooks/useExecutiveBrief'
import { useBoardReadySummary, useWeeklySummaryData } from '../hooks/useDashboardData'
import { useEscapeKey } from '../hooks/useEscapeKey'
import { formatChange, formatRelative, formatShortDate } from '../utils/format'
import './ReportsPage.css'

const SUMMARY_DAYS = 7
const YEAR = new Date().getFullYear()
const titleCase = (value) =>
  String(value || '')
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
const asList = (value) => (Array.isArray(value) ? value.filter(Boolean) : [])

const changedEntry = (item) => ({
  label:
    [
      item.change_pct != null ? formatChange(item.change_pct) : null,
      item.metric,
      item.entity_name && `· ${item.entity_name}`,
    ]
      .filter(Boolean)
      .join(' ') || titleCase(item.type),
  detail: item.description || '',
})
const riskEntry = (item) => ({
  label:
    [titleCase(item.type), item.severity && `(${String(item.severity).toLowerCase()})`].filter(Boolean).join(' ') ||
    'Risk',
  detail: item.description || '',
})

function BriefCard({ section, expanded, onToggle }) {
  const visible = expanded ? section.entries : section.entries.slice(0, 2)
  return (
    <article className="report-brief-card">
      <div className="report-card-head">
        <div>
          <span className={`report-icon ${section.tone}`}>{createElement(section.Icon, { size: 17 })}</span>
          <h3>{section.title}</h3>
        </div>
        <span className="report-card-tag">{section.tag}</span>
      </div>
      {section.entries.length ? (
        <div className="report-brief-items">
          {visible.map((entry, index) => (
            <div className="report-brief-item" key={index}>
              <strong className={section.tone}>{entry.label}</strong>
              <p>{entry.detail}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="report-empty">{section.empty}</p>
      )}
      {section.entries.length > 2 && (
        <button className="report-showall" type="button" onClick={onToggle} aria-expanded={expanded}>
          {expanded
            ? 'Show less'
            : `Show all (${section.entries.length} ${section.id === 'changed' ? 'updates' : 'items'})`}
          <ChevronDown size={15} className={expanded ? 'up' : ''} />
        </button>
      )}
    </article>
  )
}

/** Board summary as [title, paragraphs-or-list] sections, used for the dialog and the Markdown export. */
function boardSections(summary) {
  if (!summary) return []
  const recommendations = asList(summary.strategic_recommendations).map((item) =>
    typeof item === 'string'
      ? item
      : [
          item.title,
          item.description,
          item.expected_impact && `Impact: ${item.expected_impact}`,
          item.timeline && `Timeline: ${item.timeline}`,
        ]
          .filter(Boolean)
          .join(' — '),
  )
  const financial = Object.entries(summary.financial_impact || {})
    .filter(([, value]) => value)
    .map(([key, value]) => `${titleCase(key)}: ${value}`)
  return [
    [
      'Executive summary',
      String(summary.executive_summary || '')
        .split(/\n\s*\n/)
        .filter(Boolean),
      'text',
    ],
    ['Key highlights', asList(summary.key_highlights), 'list'],
    ['Strategic recommendations', recommendations, 'list'],
    ['Financial impact', financial, 'list'],
    ['Risk alerts', asList(summary.risk_alerts), 'list'],
  ].filter(([, items]) => items.length)
}

export default function ReportsPage() {
  const [expanded, setExpanded] = useState({})
  const [summaryOpen, setSummaryOpen] = useState(false)
  const closeSummary = useCallback(() => setSummaryOpen(false), [])
  useEscapeKey(summaryOpen, closeSummary)

  const weekly = useWeeklySummaryData(SUMMARY_DAYS)
  const brief = useExecutiveBrief()
  const board = useBoardReadySummary(SUMMARY_DAYS, summaryOpen)
  const summary = weekly.data || {}
  const briefData = brief.data || {}
  const sections = [
    {
      id: 'changed',
      title: 'What Changed',
      tag: 'Trajectory Shift',
      Icon: TrendingUp,
      tone: 'blue',
      entries: asList(briefData.what_changed).map(changedEntry),
      empty: brief.isLoading ? 'Loading…' : 'No notable changes in this period.',
    },
    {
      id: 'risks',
      title: 'Risks',
      tag: 'Threat Horizon',
      Icon: Shield,
      tone: 'amber',
      entries: asList(briefData.risks).map(riskEntry),
      empty: brief.isLoading ? 'Loading…' : 'No risks flagged in this period.',
    },
  ]
  const boardContent = boardSections(board.data)

  const downloadMarkdown = () => {
    const body = boardContent
      .map(
        ([title, items, kind]) =>
          `## ${title}\n\n${kind === 'list' ? items.map((item) => `- ${item}`).join('\n') : items.join('\n\n')}`,
      )
      .join('\n\n')
    const markdown = `# AIGENTZ Executive Briefing\n\nLast ${board.data?.days_analyzed || SUMMARY_DAYS} days · Generated ${formatShortDate(board.data?.generated_at || new Date())}\n\n${body}\n`
    const url = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'aigentz-executive-brief.md'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const printFullReport = () => {
    setExpanded(Object.fromEntries(sections.map((section) => [section.id, true])))
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => window.print()))
  }

  return (
    <div className={`reports-page${summaryOpen ? ' print-summary' : ''}`}>
      <header className="report-heading">
        <div>
          <div className="report-title-row">
            <h1>Reports</h1>
            <span>Executive Edition</span>
          </div>
          <p>Executive intelligence briefings, diagnostic analyses, and board-ready deliverables.</p>
        </div>
        <div className="report-actions">
          {briefData.generated_at && (
            <span className="report-generated">
              <CalendarDays size={16} />
              Brief generated {formatShortDate(briefData.generated_at)}
            </span>
          )}
          <button type="button" className="primary" onClick={printFullReport}>
            <Download size={16} />
            Export PDF
          </button>
        </div>
      </header>

      <section className="report-synthesis">
        <div className="report-synthesis-top">
          <div>
            <span className="report-synthesis-pill">
              <Sparkles size={14} />
              Weekly Synthesis
            </span>
            <small>
              Period: <strong>Last {SUMMARY_DAYS} days</strong>
            </small>
          </div>
          {weekly.isFetching && <span>Updating…</span>}
        </div>
        <h2>
          {weekly.isLoading
            ? 'Loading the weekly synthesis…'
            : weekly.isError
              ? 'The weekly synthesis could not be loaded.'
              : summary.headline || 'No synthesis is available yet.'}
        </h2>
        {summary.primary_risk && (
          <div className="report-synthesis-grid">
            <div className="risk">
              <span className="report-icon red">
                <AlertTriangle size={18} />
              </span>
              <div>
                <small>Primary Risk</small>
                <strong>{summary.primary_risk}</strong>
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="report-brief">
        <div className="report-section-head">
          <div>
            <h2>AI Executive Brief</h2>
            <span>
              {briefData.days_analyzed ? (
                <>
                  Analysis window: <strong>last {briefData.days_analyzed} days</strong>
                </>
              ) : null}
              {briefData.generated_at ? (
                <>
                  {' '}
                  · Generated: <strong>{formatRelative(briefData.generated_at)}</strong>
                </>
              ) : null}
            </span>
          </div>
          <Link to="/dashboard/recommendations" className="report-recs-link">
            View recommendations
            <ArrowRight size={14} />
          </Link>
        </div>
        {brief.isError ? (
          <p className="report-empty">The executive brief could not be loaded.</p>
        ) : (
          <div className="report-brief-grid">
            {sections.map((section) => (
              <BriefCard
                key={section.id}
                section={section}
                expanded={Boolean(expanded[section.id])}
                onToggle={() => setExpanded((current) => ({ ...current, [section.id]: !current[section.id] }))}
              />
            ))}
          </div>
        )}
      </section>

      <section className="report-governance">
        <div className="report-governance-icon">
          <Sparkles size={27} />
        </div>
        <h2>Executive Governance Ready</h2>
        <p>Consolidate insights, recommendations, and financial impact into a presentation document.</p>
        <button type="button" onClick={() => setSummaryOpen(true)}>
          <FileText size={18} />
          Generate Board-Ready Summary
        </button>
        <small>Export as PDF or Markdown for leadership and stakeholders.</small>
      </section>
      <footer className="report-footer">
        <span>© {YEAR} AIGENTZ</span>
        <span>Know Exactly What to Do Next</span>
      </footer>

      {summaryOpen && (
        <div className="report-modal-backdrop" onClick={closeSummary}>
          <div
            className="report-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-modal-title"
            aria-busy={board.isLoading}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="report-modal-head">
              <div>
                <span className="report-icon blue">
                  <BadgeCheck size={18} />
                </span>
                <h2 id="report-modal-title">Board-Ready Executive Briefing</h2>
              </div>
              <button type="button" aria-label="Close" onClick={closeSummary}>
                <X size={19} />
              </button>
            </div>
            <div className="report-modal-body">
              {board.isLoading ? (
                <p className="report-modal-note report-loading">
                  <LoaderCircle size={16} className="report-spin" />
                  Generating the summary… this can take up to a minute.
                </p>
              ) : board.isError ? (
                <p className="report-modal-note" role="alert">
                  The summary could not be generated. Close this dialog and try again.
                </p>
              ) : (
                <>
                  <p className="report-modal-note">
                    Last {board.data?.days_analyzed || SUMMARY_DAYS} days · Generated{' '}
                    {formatRelative(board.data?.generated_at)}
                  </p>
                  {boardContent.map(([title, items, kind]) => (
                    <section key={title}>
                      <h3>
                        <ArrowUpRight size={15} />
                        {title}
                      </h3>
                      {kind === 'list' ? (
                        <ul>
                          {items.map((item, index) => (
                            <li key={index}>{item}</li>
                          ))}
                        </ul>
                      ) : (
                        items.map((paragraph, index) => <p key={index}>{paragraph}</p>)
                      )}
                    </section>
                  ))}
                </>
              )}
            </div>
            <div className="report-modal-actions">
              <button type="button" onClick={downloadMarkdown} disabled={!boardContent.length}>
                <Download size={16} />
                Download Markdown
              </button>
              <button type="button" className="primary" onClick={() => window.print()} disabled={!boardContent.length}>
                <Download size={16} />
                Export PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
