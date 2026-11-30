import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { analyticsAPI } from '../services/api'
import { renderWithClient } from '../test/renderWithClient'
import RecommendationsPage from './RecommendationsPage'

vi.mock('../services/api', () => {
  const empty = () => Promise.resolve({ success: false })
  return {
    analyticsAPI: {
      getBudgetReallocationRecommendation: vi.fn(),
      getCreativeAnalysisRecommendation: vi.fn(empty),
      getPlacementOptimizationRecommendation: vi.fn(empty),
      getAudienceOptimizationRecommendation: vi.fn(empty),
      getBiddingStrategyOptimizationRecommendation: vi.fn(empty),
      getDaypartingOptimizationRecommendation: vi.fn(empty),
      getAllRecommendationsPriorities: vi.fn(() => Promise.resolve({})),
      getAppliedRecommendations: vi.fn(),
      getDailyTrend: vi.fn(() => Promise.resolve({ data: [] })),
      simulateRecommendation: vi.fn(),
      approveRecommendation: vi.fn(),
      revertExecution: vi.fn(),
    },
  }
})

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(analyticsAPI.getBudgetReallocationRecommendation).mockResolvedValue({
    success: true,
    recommendation: {
      id: 101,
      status: 'pending',
      priority: 'high',
      confidence: 90,
      revenue_lift: 4000,
      recommendation: 'Reallocate 15% budget from Men TOF (Campaign, ID: 120249649547690634) to Women TOF',
      insights: ['Source ROAS is 1.8x'],
      metrics: { source_roas: 1.8 },
      scope: {},
    },
  })
  vi.mocked(analyticsAPI.getAppliedRecommendations).mockResolvedValue({
    success: true,
    data: [
      {
        id: 7,
        recommendation_type: 'creative_analysis',
        approved_at: '2026-11-20T10:00:00',
        execution_status: 'executed',
        reverted_at: null,
        execution: { execution_id: 555 },
        recommendation: { recommendation: 'Pause the fatigued video' },
      },
      {
        id: 8,
        recommendation_type: 'budget_reallocation',
        approved_at: '2026-11-21T10:00:00',
        execution_status: 'failed',
        reverted_at: null,
        execution: null,
        recommendation: { recommendation: 'Shift budget' },
      },
    ],
  })
  vi.mocked(analyticsAPI.revertExecution).mockResolvedValue({ success: true, message: 'Execution 555 reverted.' })
})

it('lists only pending recommendations, shortened, and expands a card in place', async () => {
  renderWithClient(<RecommendationsPage />)
  const card = await screen.findByRole('button', { name: /Reallocate 15% budget from Men TOF to Women TOF/ })
  expect(card.getAttribute('aria-expanded')).toBe('false')
  expect(document.querySelectorAll('.rec-list .rec-item')).toHaveLength(1)

  fireEvent.click(card)
  expect(card.getAttribute('aria-expanded')).toBe('true')
  expect(screen.getByText('Source ROAS is 1.8x')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Approve recommendation' })).toBeTruthy()
})

it('reverts an approved recommendation only after confirmation', async () => {
  renderWithClient(<RecommendationsPage />)
  const section = (await screen.findByRole('heading', { name: 'Approved recommendations' })).closest('section')
  const rows = await within(section).findAllByRole('article')
  expect(within(rows[1]).getByRole('button', { name: /Revert/ }).disabled).toBe(true) // failed execution: nothing to roll back
  expect(within(rows[1]).getByText('failed').className).toContain('failed')

  fireEvent.click(within(rows[0]).getByRole('button', { name: /Revert/ }))
  const dialog = screen.getByRole('dialog', { name: 'Revert this recommendation?' })
  expect(analyticsAPI.revertExecution).not.toHaveBeenCalled()

  fireEvent.click(within(dialog).getByRole('button', { name: 'Revert changes' }))
  await waitFor(() => expect(analyticsAPI.revertExecution).toHaveBeenCalledWith(555))
  expect(await within(section).findByText('Execution 555 reverted.')).toBeTruthy()
})

it('closes the revert dialog with Escape without reverting', async () => {
  renderWithClient(<RecommendationsPage />)
  const section = (await screen.findByRole('heading', { name: 'Approved recommendations' })).closest('section')
  fireEvent.click((await within(section).findAllByRole('button', { name: /Revert/ }))[0])
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(analyticsAPI.revertExecution).not.toHaveBeenCalled()
})
