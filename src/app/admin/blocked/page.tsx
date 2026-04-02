'use client'

import { useState, useEffect } from 'react'
import { format, parseISO } from 'date-fns'
import { Plus, Trash2, CalendarOff } from 'lucide-react'

interface BlockedTime {
  id: string
  startDate: string
  endDate: string
  reason: string | null
  allDay: boolean
}

export default function BlockedTimesPage() {
  const [blockedTimes, setBlockedTimes] = useState<BlockedTime[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Form state
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [reason, setReason] = useState('')
  const [allDay, setAllDay] = useState(true)

  useEffect(() => {
    loadBlockedTimes()
  }, [])

  const loadBlockedTimes = async () => {
    try {
      const res = await fetch('/api/blocked-times')
      const data = await res.json()
      setBlockedTimes(data)
    } catch (err) {
      console.error('Failed to load blocked times:', err)
    } finally {
      setLoading(false)
    }
  }

  const addBlockedTime = async () => {
    if (!startDate || !endDate) return
    
    setSaving(true)
    try {
      const res = await fetch('/api/blocked-times', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          startDate: allDay ? `${startDate}T00:00:00` : startDate,
          endDate: allDay ? `${endDate}T23:59:59` : endDate,
          reason: reason || null,
          allDay
        })
      })

      if (res.ok) {
        await loadBlockedTimes()
        setStartDate('')
        setEndDate('')
        setReason('')
      }
    } catch (err) {
      console.error('Failed to add blocked time:', err)
    } finally {
      setSaving(false)
    }
  }

  const deleteBlockedTime = async (id: string) => {
    try {
      await fetch(`/api/blocked-times/${id}`, { method: 'DELETE' })
      await loadBlockedTimes()
    } catch (err) {
      console.error('Failed to delete blocked time:', err)
    }
  }

  const formatDateRange = (start: string, end: string, isAllDay: boolean) => {
    const startDate = parseISO(start)
    const endDate = parseISO(end)
    
    if (isAllDay) {
      if (format(startDate, 'yyyy-MM-dd') === format(endDate, 'yyyy-MM-dd')) {
        return format(startDate, 'EEEE, MMMM d, yyyy')
      }
      return `${format(startDate, 'MMM d')} - ${format(endDate, 'MMM d, yyyy')}`
    }
    
    return `${format(startDate, 'MMM d, h:mm a')} - ${format(endDate, 'MMM d, h:mm a')}`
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
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Blocked Times</h1>
        <p className="text-gray-500 mt-1">Block specific dates when you&apos;re unavailable (travel, holidays, etc.)</p>
      </div>

      {/* Add Block Form */}
      <div className="bg-white rounded-xl shadow-sm p-6 mb-8">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Block Time Off</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              min={startDate}
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Reason (optional)</label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Travel, Holiday"
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>
          
          <div className="flex items-end">
            <button
              onClick={addBlockedTime}
              disabled={saving || !startDate || !endDate}
              className="flex items-center gap-2 px-4 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 transition w-full justify-center"
            >
              <Plus className="w-5 h-5" />
              Block Time
            </button>
          </div>
        </div>
        
        <label className="flex items-center gap-2 text-sm text-gray-600">
          <input
            type="checkbox"
            checked={allDay}
            onChange={(e) => setAllDay(e.target.checked)}
            className="rounded text-blue-600"
          />
          All day (blocks entire dates)
        </label>
      </div>

      {/* Blocked Times List */}
      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="p-6 border-b">
          <h2 className="text-lg font-semibold text-gray-900">Upcoming Blocked Times</h2>
        </div>
        
        {blockedTimes.length === 0 ? (
          <div className="p-12 text-center text-gray-500">
            <CalendarOff className="w-12 h-12 mx-auto mb-4 text-gray-300" />
            <p>No blocked times. Your full schedule is available for bookings.</p>
          </div>
        ) : (
          <div className="divide-y">
            {blockedTimes.map((block) => (
              <div key={block.id} className="p-6 flex items-center justify-between hover:bg-gray-50">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-red-100 rounded-lg">
                    <CalendarOff className="w-6 h-6 text-red-600" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">
                      {formatDateRange(block.startDate, block.endDate, block.allDay)}
                    </p>
                    {block.reason && (
                      <p className="text-sm text-gray-500">{block.reason}</p>
                    )}
                  </div>
                </div>
                
                <button
                  onClick={() => deleteBlockedTime(block.id)}
                  className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
