import axios from 'axios'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import api, { analyticsAPI } from './api.js'

let refreshed

beforeEach(() => {
  refreshed = false
  sessionStorage.clear()
  // First attempt of every request is rejected with 401 until the token is refreshed
  api.defaults.adapter = async (config) => {
    if (!refreshed) {
      const error = new Error('Unauthorized')
      error.config = config
      error.response = { status: 401, data: {}, headers: {}, config }
      throw error
    }
    return { data: { ok: config.url }, status: 200, statusText: 'OK', headers: {}, config }
  }
})

afterEach(() => {
  vi.restoreAllMocks()
})

it('refreshes the token once for many requests that fail at the same time', async () => {
  const post = vi.spyOn(axios, 'post').mockImplementation(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10))
    refreshed = true
    return { data: { access_token: 'fresh-token' } }
  })
  const results = await Promise.all([
    analyticsAPI.getSummary(30),
    analyticsAPI.getCampaigns(),
    analyticsAPI.getDataStatus(),
  ])

  expect(post).toHaveBeenCalledTimes(1)
  expect(results.map((result) => result.ok)).toEqual(['/summary', '/campaigns', '/data-status'])
  expect(sessionStorage.getItem('access_token')).toBe('fresh-token')
})

it('redirects to the login page once when the refresh fails', async () => {
  vi.spyOn(axios, 'post').mockRejectedValue(new Error('refresh failed'))
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const assign = vi.fn()
  vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, pathname: '/dashboard', assign })

  const outcomes = await Promise.allSettled([analyticsAPI.getSummary(30), analyticsAPI.getCampaigns()])

  expect(outcomes.every((outcome) => outcome.status === 'rejected')).toBe(true)
  expect(assign).toHaveBeenCalledTimes(1)
  expect(assign).toHaveBeenCalledWith('/login')
})
