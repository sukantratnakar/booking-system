'use client'

import { useState, useEffect } from 'react'
import { Plus, Trash2, Clock } from 'lucide-react'

interface Availability {
  id: string
  dayOfWeek: number
  startTime: string
  endTime: string
  isActive: boolean
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const TIME_OPTIONS = [
  '06:00', '06:30', '07:00', '07:30', '08:00', '08:30', '09:00', '09:30',
  '10:00', '10:30', '11:00', '11:30', '12:00', '12:30', '13:00', '13:30',
  '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30',
  '18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00', '21:30', '22:00'
]

export default function AvailabilityPage() {
  const [availability, setAvailability] = useState<Availability[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // New slot form
  const [selectedDay, setSelectedDay] = useState('1') // Monday
  const [startTime, setStartTime] = useState('10:00')
  const [endTime, setEndTime] = useState('15:30')

  useEffect(() => {
    loadAvailability()
  }, [])

  const loadAvailability = async () => {
    try {
      const res = await fetch('/api/availability')
      const data = await res.json()
      setAvailability(data)
    } catch (err) {
      console.error('Failed to load availability:', err)
    } finally {
      setLoading(false)
    }
  }

  const addSlot = async () => {
    setSaving(true)
    try {
      const res = await fetch('/api/availability', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dayOfWeek: parseInt(selectedDay),
          startTime,
          endTime,
          isActive: true
        })
      })

      if (res.ok) {
        await loadAvailability()
      }
    } catch (err) {
      console.error('Failed to add slot:', err)
    } finally {
      setSaving(false)
    }
  }

  const deleteSlot = async (id: string) => {
    try {
      await fetch(`/api/availability/${id}`, { method: 'DELETE' })
      await loadAvailability()
    } catch (err) {
      console.error('Failed to delete slot:', err)
    }
  }

  const formatTime = (time: string) => {
    const [hours, minutes] = time.split(':').map(Number)
    const period = hours >= 12 ? 'PM' : 'AM'
    const hour12 = hours % 12 || 12
    return `${hour12}:${minutes.toString().padStart(2, '0')} ${period}`
  }

  // Group by day
  const groupedAvailability = DAYS.map((day, index) => ({
    day,
    dayOfWeek: index,
    slots: availability.filter(a => a.dayOfWeek === index)
  }))

  const applyDefaultSchedule = async () => {
    if (!confirm('This will replace your current availability with default hours (Mon-Fri 10 AM - 3:30 PM, 7 PM - 9 PM). Continue?')) return

    setSaving(true)
    try {
      // Delete all existing
      await fetch('/api/availability', { method: 'DELETE' })

      // Add default slots for Monday - Friday
      for (let day = 1; day <= 5; day++) {
        // Morning slot: 10 AM - 3:30 PM
        await fetch('/api/availability', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            dayOfWeek: day,
            startTime: '10:00',
            endTime: '15:30',
            isActive: true
          })
        })

        // Evening slot: 7 PM - 9 PM
        await fetch('/api/availability', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            dayOfWeek: day,
            startTime: '19:00',
            endTime: '21:00',
            isActive: true
          })
        })
      }

      await loadAvailability()
    } catch (err) {
      console.error('Failed to apply default schedule:', err)
    } finally {
      setSaving(false)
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
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Availability</h1>
          <p className="text-gray-500 mt-1">Set your available hours for each day of the week</p>
        </div>
        <button
          onClick={applyDefaultSchedule}
          disabled={saving}
          className="px-4 py-2 text-blue-600 border border-blue-600 rounded-lg hover:bg-blue-50 transition"
        >
          Apply Default Schedule
        </button>
      </div>

      {/* Add New Slot */}
      <div className="bg-white rounded-xl shadow-sm p-6 mb-8">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Add Time Slot</h2>
        <div className="flex flex-wrap gap-4 items-end">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Day</label>
            <select
              value={selectedDay}
              onChange={(e) => setSelectedDay(e.target.value)}
              className="p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              {DAYS.map((day, index) => (
                <option key={day} value={index}>{day}</option>
              ))}
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Start Time</label>
            <select
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              {TIME_OPTIONS.map((time) => (
                <option key={time} value={time}>{formatTime(time)}</option>
              ))}
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">End Time</label>
            <select
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              {TIME_OPTIONS.map((time) => (
                <option key={time} value={time}>{formatTime(time)}</option>
              ))}
            </select>
          </div>
          
          <button
            onClick={addSlot}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
          >
            <Plus className="w-5 h-5" />
            Add Slot
          </button>
        </div>
      </div>

      {/* Weekly Schedule */}
      <div className="bg-white rounded-xl shadow-sm overflow-hidden">
        <div className="p-6 border-b">
          <h2 className="text-lg font-semibold text-gray-900">Weekly Schedule</h2>
        </div>
        
        <div className="divide-y">
          {groupedAvailability.map(({ day, dayOfWeek, slots }) => (
            <div key={day} className="p-6 flex items-start gap-6">
              <div className="w-32 flex-shrink-0">
                <span className={`font-medium ${slots.length > 0 ? 'text-gray-900' : 'text-gray-400'}`}>
                  {day}
                </span>
              </div>
              
              <div className="flex-1">
                {slots.length === 0 ? (
                  <span className="text-gray-400 text-sm">Not available</span>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {slots.map((slot) => (
                      <div
                        key={slot.id}
                        className="flex items-center gap-2 px-3 py-2 bg-blue-50 text-blue-700 rounded-lg"
                      >
                        <Clock className="w-4 h-4" />
                        <span className="text-sm font-medium">
                          {formatTime(slot.startTime)} - {formatTime(slot.endTime)}
                        </span>
                        <button
                          onClick={() => deleteSlot(slot.id)}
                          className="ml-1 p-1 text-blue-500 hover:text-red-500 hover:bg-red-50 rounded transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Info */}
      <div className="mt-6 p-4 bg-blue-50 rounded-lg">
        <p className="text-sm text-blue-700">
          <strong>Note:</strong> These are your recurring weekly hours. To block specific dates (travel, holidays), 
          use the <a href="/admin/blocked" className="underline">Blocked Times</a> page.
        </p>
      </div>
    </div>
  )
}
