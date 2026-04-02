'use client'

import { useParams } from 'next/navigation'
import { XCircle } from 'lucide-react'
import Header from '@/components/Header'

export default function CancelPage() {
  const params = useParams()
  const bookingId = params.id as string

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center p-6">
      <Header />
      <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-8 text-center mt-12">
        {/* Cancel Icon */}
        <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <XCircle className="w-10 h-10 text-red-600" />
        </div>

        <h1 className="text-3xl font-bold text-gray-900 mb-2">Payment Cancelled</h1>
        <p className="text-gray-600 mb-8">
          Your payment was not completed. Your booking is still pending.
        </p>

        <div className="flex flex-wrap gap-3 justify-center">
          <a
            href={`/checkout/${bookingId}`}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium"
          >
            Try Again
          </a>
          <a
            href="/book"
            className="px-6 py-3 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition font-medium"
          >
            Book a Different Session
          </a>
        </div>

        <p className="text-gray-500 text-sm mt-8">
          Need help? Contact us at the booking page.
        </p>
      </div>
    </div>
  )
}
