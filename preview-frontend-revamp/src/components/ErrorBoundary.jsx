import { Component } from 'react'
import BrandLogo from './BrandLogo'

/** Catches render errors so one broken section shows a message instead of a blank page. */
export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('Unhandled UI error:', error, info?.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <main className="min-h-screen bg-[#f7f9fc] flex items-center justify-center p-4">
        <div className="text-center max-w-sm" role="alert">
          <BrandLogo className="w-40 h-auto mx-auto mb-8" />
          <h1 className="text-xl font-semibold text-gray-900 mb-2">Something went wrong</h1>
          <p className="text-[14px] text-gray-500 mb-6 leading-relaxed">
            This page hit an unexpected error. Reload to try again; if it keeps happening, go back to the chat.
          </p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#1b63b0] text-white rounded-xl text-[14px] font-semibold hover:bg-[#164f8e]"
            >
              Reload page
            </button>
            <a
              href="/"
              className="px-5 py-2.5 border border-gray-300 rounded-xl text-[14px] font-semibold text-gray-700 hover:bg-gray-50"
            >
              Go to chat
            </a>
          </div>
        </div>
      </main>
    )
  }
}
