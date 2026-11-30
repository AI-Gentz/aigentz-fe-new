import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import App from './App'

vi.mock('./context/AuthContext', () => ({ AuthProvider: ({ children }) => children }))
vi.mock('./context/ModalContext', () => ({ ModalProvider: ({ children }) => children }))
vi.mock('./components/AuthRoute', () => ({ default: ({ children }) => children }))
vi.mock('./components/Dashboard', () => ({ default: ({ view = 'home' }) => <div>Dashboard: {view}</div> }))
vi.mock('./components/AigentzLandingPage', () => ({ default: () => <div>AIGENTZ introduction</div> }))
vi.mock('./components/LoginPage', () => ({ default: () => <div>Sign in</div> }))
vi.mock('./components/OnboardingPage', () => ({ default: () => <div>Onboarding</div> }))
vi.mock('./components/NotFoundPage', () => ({ default: () => <div>Page not found</div> }))

describe('app routes', () => {
  it('opens the AIGENTZ page at /', async () => {
    window.history.replaceState({}, '', '/')
    render(<App />)
    expect(await screen.findByText('AIGENTZ introduction')).toBeTruthy()
  })

  it('opens a saved conversation link in the chat', async () => {
    window.history.replaceState({}, '', '/chat/old-conversation')
    render(<App />)
    expect(window.location.pathname).toBe('/chat/old-conversation')
    expect(await screen.findByText('AIGENTZ introduction')).toBeTruthy()
  })

  it('redirects the old /aigentx address to /aigentz', async () => {
    window.history.replaceState({}, '', '/aigentx')
    render(<App />)
    await waitFor(() => expect(window.location.pathname).toBe('/aigentz'))
  })

  it('keeps the AIGENTZ introduction and dashboard sections available', async () => {
    window.history.replaceState({}, '', '/aigentz')
    const { unmount } = render(<App />)
    expect(await screen.findByText('AIGENTZ introduction')).toBeTruthy()
    unmount()

    window.history.replaceState({}, '', '/dashboard/recommendations')
    render(<App />)
    expect(await screen.findByText('Dashboard: recommendations')).toBeTruthy()
  })
})
