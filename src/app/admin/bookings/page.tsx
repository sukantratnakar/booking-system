'use client'

import { useState, useEffect } from 'react'
import { format, parseISO, isToday, isTomorrow, isPast } from 'date-fns'
import { formatInTimeZone } from 'date-fns-tz'
import { Calendar, Clock, MapPin, Mail, Phone, MessageSquare, X, Check, ExternalLink } from 'lucide-react'

interface Booking {
  id: string
  clientName: string
  clientEmail: string
  clientPhone: string | null
  clientTimezone: string
  scheduledAt: string
  duration: number
  location: string
  locationDetails: string | null
  agenda: string | null
  status: string
  paymentStatus: string
  program: {
    name: string
    isPaid: boolean
    price: number
  }
}

const TIMEZONE = 'America/Regina'

const LOCATION_LABELS: Record<string, string> = {
  google_meet: 'Google Meet',
  zoho: 'Zoho Meeting',
  studio: 'Studio',
  client_location: 'Client Location'
}

export default function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'upcoming' | 'past' | 'all'>('upcoming')
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null)

  useEffect(() => {
    loadBookings()
  }, [filter])

  const loadBookings = async () => {
    setLoading(true)
    try {
      const params = filter === 'upcoming' ? '?upcoming=true' : ''
      const res = await fetch(`/api/bookings${params}`)
      let data = await res.json()
      
      if (filter === 'past') {
        data = data.filter((b: Booking) => isPast(parseISO(b.scheduledAt)))
      }
      
      setBookings(data)
    } catch (err) {
      console.error('Failed to load bookings:', err)
    } finally {
      setLoading(false)
    }
  }

  const updateStatus = async (id: string, status: string) => {
    try {
      await fetch(`/api/bookings/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      })
      await loadBookings()
      setSelectedBooking(null)
    } catch (err) {
      console.error('Failed to update booking:', err)
    }
  }

  const getDateLabel = (dateStr: string) => {
    const date = parseISO(dateStr)
    if (isToday(date)) return 'Today'
    if (isTomorrow(date)) return 'Tomorrow'
    return formatInTimeZone(date, TIMEZONE, 'EEE, MMM d')
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'confirmed': return 'bg-green-100 text-green-700'
      case 'pending': return 'bg-yellow-100 text-yellow-700'
      case 'cancelled': return 'bg-red-100 text-red-700'
      case 'completed': return 'bg-blue-100 text-blue-700'
      default: return 'bg-gray-100 text-gray-700'
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Bookings</h1>
        
        <div className="flex gap-2">
          {(['upcoming', 'past', 'all'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-lg font-medium transition
                ${filter === f 
                  ? 'bg-blue-600 text-white' 
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {bookings.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm p-12 text-center text-gray-500">
          <Calendar className="w-12 h-12 mx-auto mb-4 text-gray-300" />
          <p>No {filter} bookings found.</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Date & Time</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Client</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Program</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Location</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Status</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-gray-900">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {bookings.map((booking) => (
                <tr key={booking.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4">
                    <div>
                      <p className="font-medium text-gray-900">
                        {getDateLabel(booking.scheduledAt)}
                      </p>
                      <p className="text-sm text-gray-500">
                        {formatInTimeZone(parseISO(booking.scheduledAt), TIMEZONE, 'h:mm a')} ({booking.duration} min)
                      </p>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div>
                      <p className="font-medium text-gray-900">{booking.clientName}</p>
                      <p className="text-sm text-gray-500">{booking.clientEmail}</p>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-gray-900">{booking.program.name}</p>
                    {booking.program.isPaid && (
                      <p className="text-sm text-gray-500">${booking.program.price} CAD</p>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-1 text-gray-700">
                      <MapPin className="w-4 h-4" />
                      {LOCATION_LABELS[booking.location] || booking.location}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(booking.status)}`}>
                      {booking.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => setSelectedBooking(booking)}
                      className="text-blue-600 hover:text-blue-700 text-sm font-medium"
                    >
                      View Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Booking Detail Modal */}
      {selectedBooking && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl w-full max-w-2xl mx-4 shadow-xl max-h-[90vh] overflow-auto">
            <div className="flex items-center justify-between p-6 border-b sticky top-0 bg-white">
              <h2 className="text-xl font-semibold text-gray-900">Booking Details</h2>
              <button
                onClick={() => setSelectedBooking(null)}
                className="p-2 hover:bg-gray-100 rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Date & Time */}
              <div className="flex items-start gap-4">
                <div className="p-3 bg-blue-100 rounded-lg">
                  <Calendar className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Date & Time (Saskatoon)</p>
                  <p className="font-semibold text-gray-900">
                    {formatInTimeZone(parseISO(selectedBooking.scheduledAt), TIMEZONE, 'EEEE, MMMM d, yyyy')}
                  </p>
                  <p className="text-gray-700">
                    {formatInTimeZone(parseISO(selectedBooking.scheduledAt), TIMEZONE, 'h:mm a')} - {selectedBooking.duration} minutes
                  </p>
                </div>
              </div>

              {/* Client Info */}
              <div className="flex items-start gap-4">
                <div className="p-3 bg-green-100 rounded-lg">
                  <Mail className="w-6 h-6 text-green-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Client</p>
                  <p className="font-semibold text-gray-900">{selectedBooking.clientName}</p>
                  <p className="text-gray-700">{selectedBooking.clientEmail}</p>
                  {selectedBooking.clientPhone && (
                    <p className="text-gray-700">{selectedBooking.clientPhone}</p>
                  )}
                  <p className="text-sm text-gray-500">Timezone: {selectedBooking.clientTimezone}</p>
                </div>
              </div>

              {/* Program */}
              <div className="flex items-start gap-4">
                <div className="p-3 bg-purple-100 rounded-lg">
                  <Clock className="w-6 h-6 text-purple-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Program</p>
                  <p className="font-semibold text-gray-900">{selectedBooking.program.name}</p>
                  {selectedBooking.program.isPaid && (
                    <p className="text-gray-700">${selectedBooking.program.price} CAD</p>
                  )}
                </div>
              </div>

              {/* Location */}
              <div className="flex items-start gap-4">
                <div className="p-3 bg-orange-100 rounded-lg">
                  <MapPin className="w-6 h-6 text-orange-600" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Location</p>
                  <p className="font-semibold text-gray-900">
                    {LOCATION_LABELS[selectedBooking.location] || selectedBooking.location}
                  </p>
                  {selectedBooking.locationDetails && (
                    <p className="text-gray-700">{selectedBooking.locationDetails}</p>
                  )}
                </div>
              </div>

              {/* Agenda */}
              {selectedBooking.agenda && (
                <div className="flex items-start gap-4">
                  <div className="p-3 bg-gray-100 rounded-lg">
                    <MessageSquare className="w-6 h-6 text-gray-600" />
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Agenda</p>
                    <p className="text-gray-900">{selectedBooking.agenda}</p>
                  </div>
                </div>
              )}

              {/* Status */}
              <div className="border-t pt-6">
                <p className="text-sm text-gray-500 mb-3">Status</p>
                <div className="flex gap-2">
                  {['confirmed', 'completed', 'cancelled'].map((status) => (
                    <button
                      key={status}
                      onClick={() => updateStatus(selectedBooking.id, status)}
                      className={`px-4 py-2 rounded-lg font-medium transition
                        ${selectedBooking.status === status 
                          ? getStatusColor(status) 
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                    >
                      {status.charAt(0).toUpperCase() + status.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
