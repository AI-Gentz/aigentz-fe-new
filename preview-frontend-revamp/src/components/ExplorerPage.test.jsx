import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { analyticsAPI } from '../services/api'
import { renderWithClient } from '../test/renderWithClient'
import ExplorerPage from './ExplorerPage'

vi.mock('../services/api', () => ({
  analyticsAPI: { getPerformanceExplorer: vi.fn(), getPerformanceAdSets: vi.fn(), getPerformanceAds: vi.fn() },
}))

const row = (id, name, spend, revenue, extra = {}) => ({
  id,
  name,
  spend,
  revenue,
  roas: revenue / spend,
  purchases: 10,
  ctr: 2,
  reach: 1000,
  frequency: 2,
  impressions: 5000,
  clicks: 100,
  link_clicks: 80,
  objective: 'OUTCOME_SALES',
  funnel_stage: 'conversion',
  ...extra,
})

beforeEach(() => {
  vi.mocked(analyticsAPI.getPerformanceExplorer).mockResolvedValue({
    data: [row('c1', 'Summer Collection', 1000, 8000), row('c2', 'Brand Awareness', 2000, 4000)],
  })
  vi.mocked(analyticsAPI.getPerformanceAdSets).mockResolvedValue({
    data: [row('s1', 'Lookalike 1%', 500, 2000, { campaign_name: 'Summer Collection' })],
  })
  vi.mocked(analyticsAPI.getPerformanceAds).mockResolvedValue({
    data: [row('a1', 'Hero video', 300, 900, { frequency: 3.6 }), row('a2', 'Carousel', 200, 800)],
  })
})

it('shows the table above the live visuals and filters campaigns', async () => {
  renderWithClient(<ExplorerPage />)
  const table = await screen.findByRole('table')
  await waitFor(() => expect(within(table).getAllByRole('row')).toHaveLength(3))
  const visuals = screen.getByRole('heading', { name: 'Performance Visuals' })
  expect(visuals.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy() // table first
  expect(screen.getAllByRole('article')).toHaveLength(6)
  expect(within(table).getAllByRole('row')[1].textContent).toContain('Brand Awareness') // sorted by spend
  expect(screen.getByText('3.6x • High')).toBeTruthy() // ad frequency above the healthy range is flagged

  fireEvent.change(screen.getByRole('searchbox', { name: 'Search' }), { target: { value: 'summer' } })
  expect(within(table).getAllByRole('row')).toHaveLength(2)
})

it('switches between campaigns, ad sets and ads and changes the period', async () => {
  renderWithClient(<ExplorerPage />)
  await screen.findByRole('tab', { name: /Ads 2/ })
  fireEvent.click(screen.getByRole('tab', { name: /Ad Sets 1/ }))
  expect(within(screen.getByRole('table')).getByText('Lookalike 1%')).toBeTruthy()

  fireEvent.click(screen.getByRole('button', { name: '7D' }))
  await waitFor(() => expect(analyticsAPI.getPerformanceExplorer).toHaveBeenCalledWith(7, expect.anything()))
})

it('explains when the data cannot be loaded', async () => {
  vi.mocked(analyticsAPI.getPerformanceExplorer).mockRejectedValue(new Error('down'))
  renderWithClient(<ExplorerPage />)
  expect(await screen.findByText('This data could not be loaded.')).toBeTruthy()
})
