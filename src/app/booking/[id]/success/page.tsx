'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { format, parseISO } from 'date-fns'
import { formatInTimeZone } from 'date-fns-tz'
import { Calendar, Clock, MapPin, Check, Loader2 } from 'lucide-react'
import Header from '@/components/Header'

interface Booking {
  id: string
  clientName: string
  scheduledAt: string
  duration: number
  location: string
  locationDetails: string | null
  meetingLink: string | null
  program: {
    name: string
  }
}

const TIMEZONE = 'America/Regina'

const LOCATION_LABELS: Record<string, string> = {
  google_meet: 'Google Meet',
  zoho: 'Zoho Meeting',
  studio: '1012 Willowgrove Crescent, Saskatoon, SK',
  client_location: 'Client Location'
}

export default function SuccessPage() {
  const params = useParams()
  const bookingId = params.id as string

  const [booking, setBooking] = useState<Booking | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadBooking() {
      try {
        const res = await fetch(`/api/bookings/${bookingId}`)
        if (res.ok) {
          const data = await res.json()
          setBooking(data)
        }
      } catch (err) {
        console.error('Failed to load booking:', err)
      } finally {
        setLoading(false)
      }
    }
    loadBooking()
  }, [bookingId])

  // Generate calendar URLs
  const getGoogleCalendarUrl = () => {
    if (!booking) return ''
    const start = new Date(booking.scheduledAt)
    const end = new Date(start.getTime() + booking.duration * 60000)
    const formatDate = (d: Date) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'
    
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: `${booking.program.name} with Sukant Ratnakar`,
      dates: `${formatDate(start)}/${formatDate(end)}`,
      details: booking.meetingLink ? `Meeting Link: ${booking.meetingLink}` : '',
      location: LOCATION_LABELS[booking.location] || booking.locationDetails || ''
    })
    return `https://calendar.google.com/calendar/render?${params}`
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
      </div>
    )
  }

  if (!booking) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl p-8 max-w-md text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Booking Not Found</h1>
          <a href="/book" className="text-blue-600 hover:text-blue-700">← Book a new meeting</a>
        </div>
      </div>
    )
  }

  const dateLabel = formatInTimeZone(parseISO(booking.scheduledAt), TIMEZONE, 'EEEE, MMMM d, yyyy')
  const timeLabel = formatInTimeZone(parseISO(booking.scheduledAt), TIMEZONE, 'h:mm a')

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center p-6">
      <Header />
      <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-8 text-center mt-12">
        {/* Success Icon */}
        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <Check className="w-10 h-10 text-green-600" />
        </div>

        <h1 className="text-3xl font-bold text-gray-900 mb-2">Payment Successful!</h1>
        <p className="text-gray-600 mb-8">
          Your booking is confirmed. A confirmation email has been sent to you.
        </p>

        {/* Booking Details */}
        <div className="bg-gray-50 rounded-xl p-6 text-left mb-8">
          <h2 className="font-semibold text-gray-900 mb-4">{booking.program.name}</h2>
          
          <div className="space-y-3">
            <div className="flex items-center gap-3 text-gray-700">
              <Calendar className="w-5 h-5 text-blue-600" />
              <span>{dateLabel}</span>
            </div>
            <div className="flex items-center gap-3 text-gray-700">
              <Clock className="w-5 h-5 text-blue-600" />
              <span>{timeLabel} ({booking.duration} minutes)</span>
            </div>
            <div className="flex items-center gap-3 text-gray-700">
              <MapPin className="w-5 h-5 text-blue-600" />
              <span>{LOCATION_LABELS[booking.location] || booking.locationDetails}</span>
            </div>
          </div>

          {booking.meetingLink && (
            <div className="mt-4 pt-4 border-t">
              <a 
                href={booking.meetingLink}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:text-blue-700 font-medium"
              >
                Join Meeting →
              </a>
            </div>
          )}
        </div>

        {/* Calendar Links */}
        <div className="flex flex-wrap gap-3 justify-center">
          <a
            href={getGoogleCalendarUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
          >
            Add to Google Calendar
          </a>
          <a
            href="/book"
            className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition"
          >
            Book Another
          </a>
        </div>

        <p className="text-gray-500 text-sm mt-8">
          You&apos;ll receive a reminder 30 minutes before the meeting.
        </p>
      </div>
    </div>
  )
}
