import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import BrandLogo from './BrandLogo'
import { usePageTitle } from '../hooks/usePageTitle'

export default function NotFoundPage() {
  usePageTitle('Page not found')
  return (
    <main className="min-h-screen bg-[#f7f9fc] flex items-center justify-center p-4">
      <div className="text-center">
        <BrandLogo className="w-40 h-auto mx-auto mb-8" />
        <p className="text-[120px] font-bold text-gray-200 leading-none select-none">404</p>
        <h1 className="text-xl font-semibold text-gray-900 mt-2 mb-2">Page not found</h1>
        <p className="text-[14px] text-gray-500 mb-8 max-w-sm mx-auto leading-relaxed">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1b63b0] text-white rounded-xl text-[14px] font-semibold hover:bg-[#164f8e] transition-colors shadow-sm"
        >
          <ArrowLeft size={15} />
          Back to Dashboard
        </Link>
      </div>
    </main>
  )
}
