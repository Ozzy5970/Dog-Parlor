import React from 'react'
import { Link, useLocation } from 'react-router-dom'

interface LayoutProps {
  children: React.ReactNode
}

export default function Layout({ children }: LayoutProps) {
  const location = useLocation()
  const booking = location.pathname === '/book'

  return (
    <div className="min-h-screen bg-slate-50/50 text-slate-800 flex flex-col font-sans selection:bg-indigo-500/10 selection:text-indigo-900 overflow-x-hidden">
      <main className={`flex-grow w-full mx-auto px-4 transition-all duration-200 ${
        booking ? 'max-w-5xl flex flex-col' : location.pathname === '/'
            ? 'max-w-5xl py-6 md:py-10'
            : 'max-w-4xl pt-8 pb-16 sm:pt-12 sm:pb-20'
      }`}>
        {booking ? children : location.pathname === '/' ? (
          <div className="min-h-[500px]">
            {children}
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow-xs border border-slate-200/80 p-4 sm:p-6 md:p-8 min-h-[500px]">
            {children}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className={'bg-white border-t border-slate-200 mt-auto '+(booking?'bookingFooter':'py-6')}>
        <div className="w-full mx-auto px-4 text-center text-xs font-semibold text-slate-500 space-y-2.5 max-w-4xl">
            <div className="flex justify-center space-x-4 mb-1">
              <Link to="/privacy" className="text-slate-500 hover:text-indigo-600 transition-colors focus:outline-none focus:underline">Privacy Policy</Link>
              <span className="text-slate-300 font-normal">•</span>
              <Link to="/terms" className="text-slate-500 hover:text-indigo-600 transition-colors focus:outline-none focus:underline">Terms</Link>
              <span className="text-slate-300 font-normal">•</span>
              <Link to="/booking-policy" className="text-slate-500 hover:text-indigo-600 transition-colors focus:outline-none focus:underline">Booking Policy</Link>
            </div>
          <p>© {new Date().getFullYear()} Dog Parlour. All rights reserved.</p>
        </div>
      </footer>

    </div>
  )
}
