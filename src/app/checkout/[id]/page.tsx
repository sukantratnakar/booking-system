'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { format, parseISO } from 'date-fns'
import { formatInTimeZone } from 'date-fns-tz'
import { Calendar, Clock, CreditCard, Loader2 } from 'lucide-react'
import Header from '@/components/Header'

interface Booking {
  id: string
  clientName: string
  clientEmail: string
  scheduledAt: string
  duration: number
  location: string
  paymentStatus: string
  amount: number
  currency: string
  program: {
    name: string
    description: string | null
  }
}

const TIMEZONE = 'America/Regina'

export default function CheckoutPage() {
  const params = useParams()
  const router = useRouter()
  const bookingId = params.id as string

  const [booking, setBooking] = useState<Booking | null>(null)
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadBooking() {
      try {
        const res = await fetch(`/api/bookings/${bookingId}`)
        if (!res.ok) throw new Error('Booking not found')
        const data = await res.json()
        
        // If already paid, redirect to success
        if (data.paymentStatus === 'completed') {
          router.push(`/booking/${bookingId}/success`)
          return
        }
        
        setBooking(data)
      } catch (err) {
        setError('Booking not found')
      } finally {
        setLoading(false)
      }
    }
    loadBooking()
  }, [bookingId, router])

  const handlePayment = async () => {
    setProcessing(true)
    setError('')

    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId })
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Payment failed')
      }

      // Redirect to Stripe checkout
      if (data.url) {
        window.location.href = data.url
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Payment failed'
      setError(message)
      setProcessing(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
      </div>
    )
  }

  if (error && !booking) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl p-8 max-w-md text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Booking Not Found</h1>
          <p className="text-gray-600 mb-6">This booking doesn&apos;t exist or has already been processed.</p>
          <a href="/book" className="text-blue-600 hover:text-blue-700">← Book a new meeting</a>
        </div>
      </div>
    )
  }

  if (!booking) return null

  const dateLabel = formatInTimeZone(parseISO(booking.scheduledAt), TIMEZONE, 'EEEE, MMMM d, yyyy')
  const timeLabel = formatInTimeZone(parseISO(booking.scheduledAt), TIMEZONE, 'h:mm a')

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center p-6">
      <Header />
      <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full overflow-hidden mt-12">
        {/* Header */}
        <div className="bg-blue-600 text-white p-6">
          <h1 className="text-2xl font-bold">Complete Your Booking</h1>
          <p className="text-blue-100 mt-1">Secure payment via Stripe</p>
        </div>

        {/* Booking Details */}
        <div className="p-6">
          <div className="bg-gray-50 rounded-xl p-6 mb-6">
            <h2 className="font-semibold text-gray-900 mb-4">{booking.program.name}</h2>
            
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-3 text-gray-700">
                <Calendar className="w-5 h-5 text-blue-600" />
                <span>{dateLabel}</span>
              </div>
              <div className="flex items-center gap-3 text-gray-700">
                <Clock className="w-5 h-5 text-blue-600" />
                <span>{timeLabel} ({booking.duration} minutes)</span>
              </div>
            </div>

            <div className="border-t mt-4 pt-4">
              <div className="flex justify-between items-center">
                <span className="text-gray-600">Total</span>
                <span className="text-2xl font-bold text-gray-900">
                  ${booking.amount} {booking.currency}
                </span>
              </div>
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 text-red-700 p-4 rounded-lg mb-6">
              {error}
            </div>
          )}

          {/* Pay Button */}
          <button
            onClick={handlePayment}
            disabled={processing}
            className="w-full flex items-center justify-center gap-3 bg-blue-600 text-white py-4 px-6 rounded-xl font-semibold text-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            {processing ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <CreditCard className="w-5 h-5" />
                Pay ${booking.amount} {booking.currency}
              </>
            )}
          </button>

          <p className="text-center text-gray-500 text-sm mt-4">
            🔒 Secured by Stripe. Your payment info is never stored on our servers.
          </p>
        </div>
      </div>
    </div>
  )
}
