import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { analyticsAPI } from '../services/api'
import { renderWithClient } from '../test/renderWithClient'
import ReportsPage from './ReportsPage'

vi.mock('../services/api', () => ({
  analyticsAPI: { getWeeklySummary: vi.fn(), getExecutiveBrief: vi.fn(), getBoardReadySummary: vi.fn() },
}))

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(analyticsAPI.getWeeklySummary).mockResolvedValue({
    headline: 'ROAS held above target.',
    primary_risk: 'Creative fatigue',
    approved_actions: 2,
    budget_shift: 1000,
    currency: 'AED',
  })
  vi.mocked(analyticsAPI.getExecutiveBrief).mockResolvedValue({
    generated_at: '2026-11-25T06:00:00',
    days_analyzed: 30,
    what_changed: [{ type: 'improvement', metric: 'ROAS', change_pct: 12, description: 'Catalog ROAS improved.' }],
    risks: [{ type: 'creative_fatigue', severity: 'HIGH', description: 'Two videos exceed 3.4x frequency.' }],
  })
  vi.mocked(analyticsAPI.getBoardReadySummary).mockResolvedValue({
    executive_summary: 'Stable week.',
    key_highlights: ['ROAS up 12%'],
    strategic_recommendations: [],
    financial_impact: {},
    risk_alerts: [],
    days_analyzed: 7,
    generated_at: '2026-11-25T08:00:00',
  })
})

it('shows the live synthesis and brief', async () => {
  renderWithClient(<ReportsPage />)
  expect(await screen.findByRole('heading', { name: 'ROAS held above target.' })).toBeTruthy()
  expect(await screen.findByText('Catalog ROAS improved.')).toBeTruthy()
  expect(screen.getByText('Two videos exceed 3.4x frequency.')).toBeTruthy()
  expect(screen.getByText('Creative fatigue')).toBeTruthy()
})

it('only generates the board summary when it is requested', async () => {
  renderWithClient(<ReportsPage />)
  await screen.findByText('Catalog ROAS improved.')
  expect(analyticsAPI.getBoardReadySummary).not.toHaveBeenCalled()

  fireEvent.click(screen.getByRole('button', { name: 'Generate Board-Ready Summary' }))
  expect(await screen.findByText('Stable week.')).toBeTruthy()
  expect(screen.getByText('ROAS up 12%')).toBeTruthy()
  expect(analyticsAPI.getBoardReadySummary).toHaveBeenCalledTimes(1)
})
