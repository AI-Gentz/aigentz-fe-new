import { lazy, Suspense } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from './context/AuthContext'
import AuthRoute from './components/AuthRoute'
import ErrorBoundary from './components/ErrorBoundary'
import LoginPage from './components/LoginPage'

// Each page loads its code on first visit, so sign-in and chat don't download the dashboard.
const Dashboard = lazy(() => import('./components/Dashboard'))
const OnboardingPage = lazy(() => import('./components/OnboardingPage'))
const AigentzLandingPage = lazy(() => import('./components/AigentzLandingPage'))
const NotFoundPage = lazy(() => import('./components/NotFoundPage'))

const pageFallback = (
  <div className="min-h-screen flex items-center justify-center bg-[#f7f9fc]" role="status" aria-label="Loading page">
    <span className="h-7 w-7 rounded-full border-2 border-[#d7e6f5] border-t-[#1b63b0] animate-spin" />
  </div>
)
import { ModalProvider } from './context/ModalContext'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 60 * 1000,
      gcTime: 60 * 60 * 1000,
      refetchOnWindowFocus: false,
      refetchOnMount: false,
      // One retry keeps error states quick to appear instead of waiting through three
      retry: 1,
    },
  },
})

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ModalProvider>
          <Router>
            <ErrorBoundary>
              <Suspense fallback={pageFallback}>
                <Routes>
                  {/* Public — login only */}
                  <Route path="/login" element={<LoginPage />} />

                  {/* Protected — all business routes */}
                  {/* Chat: one layout route so the page stays mounted while the URL moves from / to /chat/:id */}
                  <Route
                    element={
                      <AuthRoute>
                        <AigentzLandingPage />
                      </AuthRoute>
                    }
                  >
                    <Route path="/" element={null} />
                    <Route path="/chat/:conversationId" element={null} />
                    <Route path="/aigentz" element={null} />
                  </Route>
                  <Route
                    path="/onboarding"
                    element={
                      <AuthRoute>
                        <OnboardingPage />
                      </AuthRoute>
                    }
                  />
                  <Route path="/aigentx" element={<Navigate to="/aigentz" replace />} />
                  <Route
                    path="/dashboard"
                    element={
                      <AuthRoute>
                        <Dashboard />
                      </AuthRoute>
                    }
                  />
                  <Route
                    path="/dashboard/explorer"
                    element={
                      <AuthRoute>
                        <Dashboard view="explorer" />
                      </AuthRoute>
                    }
                  />
                  <Route
                    path="/dashboard/recommendations"
                    element={
                      <AuthRoute>
                        <Dashboard view="recommendations" />
                      </AuthRoute>
                    }
                  />
                  <Route
                    path="/dashboard/executive-brief"
                    element={
                      <AuthRoute>
                        <Dashboard view="brief" />
                      </AuthRoute>
                    }
                  />

                  {/* Catch-all — 404 */}
                  <Route
                    path="*"
                    element={
                      <AuthRoute>
                        <NotFoundPage />
                      </AuthRoute>
                    }
                  />
                </Routes>
              </Suspense>
            </ErrorBoundary>
          </Router>
        </ModalProvider>
      </AuthProvider>
    </QueryClientProvider>
  )
}

export default App
