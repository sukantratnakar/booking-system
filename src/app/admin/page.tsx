'use client'

import { useState, useEffect } from 'react'
import { format, parseISO, isToday, isTomorrow, startOfDay, endOfDay } from 'date-fns'
import { formatInTimeZone } from 'date-fns-tz'
import { Calendar, Clock, Users, DollarSign, MapPin } from 'lucide-react'
import Link from 'next/link'

interface Booking {
  id: string
  clientName: string
  clientEmail: string
  scheduledAt: string
  duration: number
  location: string
  status: string
  program: {
    name: string
    isPaid: boolean
    price: number
  }
}

interface Stats {
  todayBookings: number
  upcomingBookings: number
  totalRevenue: number
  activePrograms: number
}

const TIMEZONE = 'America/Regina'

export default function AdminDashboard() {
  const [bookings, setBookings] = useState<Booking[]>([])
  const [stats, setStats] = useState<Stats>({
    todayBookings: 0,
    upcomingBookings: 0,
    totalRevenue: 0,
    activePrograms: 0
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadData() {
      try {
        const [bookingsRes, programsRes] = await Promise.all([
          fetch('/api/bookings?upcoming=true'),
          fetch('/api/programs')
        ])
        
        const bookingsData = await bookingsRes.json()
        const programsData = await programsRes.json()
        
        setBookings(bookingsData.slice(0, 5)) // Show next 5 bookings
        
        const today = new Date()
        const todayStart = startOfDay(today)
        const todayEnd = endOfDay(today)
        
        const todayBookings = bookingsData.filter((b: Booking) => {
          const d = new Date(b.scheduledAt)
          return d >= todayStart && d <= todayEnd
        }).length

        const totalRevenue = bookingsData
          .filter((b: Booking) => b.status === 'completed' && b.program.isPaid)
          .reduce((sum: number, b: Booking) => sum + b.program.price, 0)

        const activePrograms = programsData.filter((p: { isActive: boolean }) => p.isActive).length

        setStats({
          todayBookings,
          upcomingBookings: bookingsData.length,
          totalRevenue,
          activePrograms
        })
      } catch (err) {
        console.error('Failed to load dashboard data:', err)
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [])

  const getLocationLabel = (location: string) => {
    switch (location) {
      case 'google_meet': return 'Google Meet'
      case 'zoho': return 'Zoho Meeting'
      case 'studio': return 'Studio'
      case 'client_location': return 'Client Location'
      default: return location
    }
  }

  const getDateLabel = (dateStr: string) => {
    const date = parseISO(dateStr)
    if (isToday(date)) return 'Today'
    if (isTomorrow(date)) return 'Tomorrow'
    return formatInTimeZone(date, TIMEZONE, 'EEE, MMM d')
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
      <h1 className="text-3xl font-bold text-gray-900 mb-8">Dashboard</h1>
      
      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <div className="bg-white rounded-xl p-6 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-blue-100 rounded-lg">
              <Calendar className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{stats.todayBookings}</p>
              <p className="text-gray-500 text-sm">Today&apos;s Bookings</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-xl p-6 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-green-100 rounded-lg">
              <Clock className="w-6 h-6 text-green-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{stats.upcomingBookings}</p>
              <p className="text-gray-500 text-sm">Upcoming</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-xl p-6 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-purple-100 rounded-lg">
              <Users className="w-6 h-6 text-purple-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{stats.activePrograms}</p>
              <p className="text-gray-500 text-sm">Active Programs</p>
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-xl p-6 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-yellow-100 rounded-lg">
              <DollarSign className="w-6 h-6 text-yellow-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">${stats.totalRevenue}</p>
              <p className="text-gray-500 text-sm">Total Revenue</p>
            </div>
          </div>
        </div>
      </div>

      {/* Upcoming Bookings */}
      <div className="bg-white rounded-xl shadow-sm">
        <div className="p-6 border-b border-gray-100 flex justify-between items-center">
          <h2 className="text-xl font-semibold text-gray-900">Upcoming Bookings</h2>
          <Link href="/admin/bookings" className="text-blue-600 hover:text-blue-700 text-sm font-medium">
            View All →
          </Link>
        </div>
        
        {bookings.length === 0 ? (
          <div className="p-12 text-center text-gray-500">
            No upcoming bookings
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {bookings.map((booking) => (
              <div key={booking.id} className="p-6 flex items-center justify-between hover:bg-gray-50">
                <div className="flex items-center gap-4">
                  <div className="text-center">
                    <div className="text-sm font-semibold text-blue-600">
                      {getDateLabel(booking.scheduledAt)}
                    </div>
                    <div className="text-lg font-bold text-gray-900">
                      {formatInTimeZone(parseISO(booking.scheduledAt), TIMEZONE, 'h:mm a')}
                    </div>
                  </div>
                  <div className="w-px h-12 bg-gray-200" />
                  <div>
                    <p className="font-semibold text-gray-900">{booking.clientName}</p>
                    <p className="text-sm text-gray-500">{booking.program.name}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1 text-gray-500 text-sm">
                    <MapPin className="w-4 h-4" />
                    {getLocationLabel(booking.location)}
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-medium
                    ${booking.status === 'confirmed' ? 'bg-green-100 text-green-700' : 
                      booking.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                      'bg-gray-100 text-gray-700'}`}>
                    {booking.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
        <Link href="/admin/programs" className="bg-white rounded-xl p-6 shadow-sm hover:shadow-md transition group">
          <h3 className="font-semibold text-gray-900 group-hover:text-blue-600">Manage Programs</h3>
          <p className="text-sm text-gray-500 mt-1">Add, edit, or remove services</p>
        </Link>
        
        <Link href="/admin/availability" className="bg-white rounded-xl p-6 shadow-sm hover:shadow-md transition group">
          <h3 className="font-semibold text-gray-900 group-hover:text-blue-600">Set Availability</h3>
          <p className="text-sm text-gray-500 mt-1">Configure your working hours</p>
        </Link>
        
        <Link href="/admin/blocked" className="bg-white rounded-xl p-6 shadow-sm hover:shadow-md transition group">
          <h3 className="font-semibold text-gray-900 group-hover:text-blue-600">Block Time</h3>
          <p className="text-sm text-gray-500 mt-1">Block dates for travel or holidays</p>
        </Link>
      </div>
    </div>
  )
}
