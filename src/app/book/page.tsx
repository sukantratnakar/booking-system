'use client'

import { useState, useEffect } from 'react'
import { format, addDays, parseISO, startOfDay } from 'date-fns'
import { formatInTimeZone } from 'date-fns-tz'
import { Calendar, Clock, MapPin, User, Mail, Phone, Check, Sparkles, MessageCircle, ArrowRight } from 'lucide-react'

interface Program {
  id: string
  name: string
  description: string | null
  duration: number
  price: number
  currency: string
  isPaid: boolean
  isActive: boolean
}

interface Settings {
  businessName: string
  studioAddress: string
  timezone: string
  maxAdvanceDays: number
}

const LOCATION_OPTIONS = [
  { value: 'google_meet', label: 'Google Meet', description: 'Video call via Google Meet' },
  { value: 'zoho', label: 'Zoho Meeting', description: 'Video call via Zoho' },
  { value: 'studio', label: 'Studio (Saskatoon)', description: 'In-person meeting at the studio' },
  { value: 'client_location', label: 'Suggest a Location', description: 'Propose your own meeting location (Saskatoon only)' }
]

export default function BookingPage() {
  const [step, setStep] = useState(1)
  const [programs, setPrograms] = useState<Program[]>([])
  const [settings, setSettings] = useState<Settings | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [currentTime, setCurrentTime] = useState<Date>(new Date())
  
  // Update time every minute
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000)
    return () => clearInterval(timer)
  }, [])
  
  // Form state
  const [selectedProgram, setSelectedProgram] = useState<Program | null>(null)
  const [selectedDate, setSelectedDate] = useState<string>('')
  const [selectedTime, setSelectedTime] = useState<string>('')
  const [availableSlots, setAvailableSlots] = useState<string[]>([])
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [location, setLocation] = useState<string>('')
  const [locationDetails, setLocationDetails] = useState<string>('')
  const [agenda, setAgenda] = useState<string>('')
  
  // Client info
  const [clientName, setClientName] = useState<string>('')
  const [clientEmail, setClientEmail] = useState<string>('')
  const [clientPhone, setClientPhone] = useState<string>('')
  const [clientTimezone, setClientTimezone] = useState<string>('')
  
  // Reminder preferences
  const [reminderEmail, setReminderEmail] = useState(true)
  const [reminderTelegram, setReminderTelegram] = useState(false)
  const [telegramChatId, setTelegramChatId] = useState('')

  // Booking result
  const [bookingResult, setBookingResult] = useState<{
    id: string
    scheduledAt: string
    duration: number
    location: string
    meetingLink?: string
  } | null>(null)

  // Next available slot
  const [nextAvailable, setNextAvailable] = useState<{ date: string; time: string } | null>(null)
  const [nextAvailableLoading, setNextAvailableLoading] = useState(false)

  // Get client timezone on mount
  useEffect(() => {
    setClientTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone)
  }, [])

  // Load programs and settings
  useEffect(() => {
    async function loadData() {
      try {
        const [programsRes, settingsRes] = await Promise.all([
          fetch('/api/programs'),
          fetch('/api/settings')
        ])
        
        const programsData = await programsRes.json()
        const settingsData = await settingsRes.json()
        
        setPrograms(programsData.filter((p: Program) => p.isActive))
        setSettings(settingsData)
      } catch (err) {
        setError('Failed to load booking options')
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [])

  // Load available slots when date changes
  useEffect(() => {
    if (!selectedDate || !selectedProgram) return
    
    async function loadSlots() {
      if (!selectedProgram) return
      
      setSlotsLoading(true)
      setAvailableSlots([])
      setSelectedTime('')
      
      try {
        const res = await fetch(
          `/api/slots?date=${selectedDate}&programId=${selectedProgram.id}&timezone=${clientTimezone}`
        )
        const data = await res.json()
        setAvailableSlots(data.slots || [])
      } catch (err) {
        setError('Failed to load available times')
      } finally {
        setSlotsLoading(false)
      }
    }
    loadSlots()
  }, [selectedDate, selectedProgram, clientTimezone])

  // Find next available slot when program is selected
  useEffect(() => {
    if (!selectedProgram || !clientTimezone) return
    
    const programId = selectedProgram.id
    
    async function findNextAvailable() {
      setNextAvailableLoading(true)
      setNextAvailable(null)
      
      const today = startOfDay(new Date())
      const maxDays = settings?.maxAdvanceDays || 60
      
      // Check each day until we find an available slot
      for (let i = 1; i <= maxDays; i++) {
        const checkDate = addDays(today, i)
        const dateStr = format(checkDate, 'yyyy-MM-dd')
        
        try {
          const res = await fetch(
            `/api/slots?date=${dateStr}&programId=${programId}&timezone=${clientTimezone}`
          )
          const data = await res.json()
          
          if (data.slots && data.slots.length > 0) {
            setNextAvailable({ date: dateStr, time: data.slots[0] })
            break
          }
        } catch {
          // Continue to next day on error
        }
      }
      setNextAvailableLoading(false)
    }
    
    findNextAvailable()
  }, [selectedProgram, clientTimezone, settings?.maxAdvanceDays])

  // Get default consultation (first free one, or create virtual one)
  const consultations = programs.filter(p => !p.isPaid)
  const paidSessions = programs.filter(p => p.isPaid)
  
  // Default meeting is 45 minutes - use first consultation or create a virtual one
  const defaultMeeting = consultations.find(p => p.duration === 45) || consultations[0]

  // Generate date options
  const getDateOptions = () => {
    const options = []
    const today = startOfDay(new Date())
    const maxDays = settings?.maxAdvanceDays || 60
    
    for (let i = 1; i <= maxDays; i++) {
      const date = addDays(today, i)
      options.push({
        value: format(date, 'yyyy-MM-dd'),
        label: format(date, 'EEEE, MMMM d, yyyy'),
        dayOfWeek: date.getDay()
      })
    }
    return options
  }

  const handleSelectProgram = (program: Program) => {
    setSelectedProgram(program)
    setStep(2)
  }

  const handleLetsConnect = () => {
    if (defaultMeeting) {
      setSelectedProgram(defaultMeeting)
      setStep(2)
    }
  }

  const handleSubmit = async () => {
    setError('')
    setSubmitting(true)
    
    try {
      if (!selectedProgram || !selectedDate || !selectedTime || !location) {
        throw new Error('Please complete all required fields')
      }
      if (!clientName || !clientEmail) {
        throw new Error('Name and email are required')
      }
      if (location === 'client_location' && !locationDetails) {
        throw new Error('Please provide your suggested location')
      }

      const scheduledAt = `${selectedDate}T${selectedTime}:00`
      
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          programId: selectedProgram.id,
          clientName,
          clientEmail,
          clientPhone,
          clientTimezone,
          scheduledAt,
          location,
          locationDetails: location === 'client_location' ? locationDetails : null,
          agenda,
          reminderEmail,
          reminderTelegram,
          telegramChatId: reminderTelegram ? telegramChatId : null,
        })
      })

      const data = await res.json()
      
      if (!res.ok) {
        throw new Error(data.error || 'Failed to book appointment')
      }

      if (selectedProgram.isPaid) {
        window.location.href = `/checkout/${data.id}`
      } else {
        setBookingResult(data)
        setSuccess(true)
      }
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Something went wrong'
      setError(errorMessage)
    } finally {
      setSubmitting(false)
    }
  }

  const getGoogleCalendarUrl = () => {
    if (!bookingResult) return ''
    const start = new Date(bookingResult.scheduledAt)
    const end = new Date(start.getTime() + bookingResult.duration * 60000)
    const formatDate = (d: Date) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'
    
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: `Meeting with ${settings?.businessName || 'Sukant Ratnakar'}`,
      dates: `${formatDate(start)}/${formatDate(end)}`,
      details: agenda || '',
      location: bookingResult.location
    })
    return `https://calendar.google.com/calendar/render?${params}`
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-stone-50 to-stone-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-2 border-stone-300 border-t-stone-600"></div>
      </div>
    )
  }

  if (success && bookingResult) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-stone-50 to-stone-100 p-6">
        <div className="max-w-xl mx-auto">
          <div className="bg-white rounded-3xl shadow-sm p-8 text-center">
            <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center mx-auto mb-6">
              <Check className="w-8 h-8 text-emerald-600" />
            </div>
            <h1 className="text-2xl font-semibold text-stone-900 mb-2">You&apos;re all set!</h1>
            <p className="text-stone-600 mb-8">
              Looking forward to connecting with you. A confirmation has been sent to {clientEmail}.
            </p>
            
            <div className="bg-stone-50 rounded-2xl p-6 text-left mb-8">
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-3 text-stone-700">
                  <Calendar className="w-5 h-5 text-stone-400" />
                  <span>{formatInTimeZone(parseISO(bookingResult.scheduledAt), clientTimezone, 'EEEE, MMMM d, yyyy')}</span>
                </div>
                <div className="flex items-center gap-3 text-stone-700">
                  <Clock className="w-5 h-5 text-stone-400" />
                  <span>{formatInTimeZone(parseISO(bookingResult.scheduledAt), clientTimezone, 'h:mm a')} · {selectedProgram?.duration} minutes</span>
                </div>
                <div className="flex items-center gap-3 text-stone-700">
                  <MapPin className="w-5 h-5 text-stone-400" />
                  <span>
                    {bookingResult.location === 'google_meet' && 'Google Meet'}
                    {bookingResult.location === 'zoho' && 'Zoho Meeting'}
                    {bookingResult.location === 'studio' && settings?.studioAddress}
                    {bookingResult.location === 'client_location' && locationDetails}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <a
                href={getGoogleCalendarUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-2.5 bg-stone-900 text-white rounded-full hover:bg-stone-800 transition font-medium text-sm"
              >
                Add to Calendar
              </a>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-stone-50 to-stone-100">
      {/* Back to main site */}
      <div className="fixed top-0 left-0 right-0 bg-stone-50/80 backdrop-blur-sm z-50 border-b border-stone-200/50">
        <div className="max-w-2xl mx-auto px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-stone-400 text-sm">Book a Session</span>
            <span className="text-stone-300">•</span>
            <span className="text-stone-500 text-sm">
              {formatInTimeZone(currentTime, clientTimezone || 'America/Regina', 'EEEE, MMM d · h:mm a')}
            </span>
          </div>
          <a 
            href="https://sukantratnakar.com" 
            className="inline-flex items-center gap-2 px-3 py-1.5 bg-stone-100 hover:bg-stone-200 rounded-lg text-stone-600 hover:text-stone-800 transition text-sm"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} />
            </svg>
            SR Home
          </a>
        </div>
      </div>
      
      {/* Header */}
      <div className="pt-20 pb-8 px-6">
        <div className="max-w-2xl mx-auto text-center">
          <h1 className="text-3xl md:text-4xl font-semibold text-stone-900 mb-3">
            {settings?.businessName || 'Sukant Ratnakar'}
          </h1>
          <p className="text-stone-500 text-lg">
            Let&apos;s find a time to connect.
          </p>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-6 pb-12">
        {/* Step 1: Select Service */}
        {step === 1 && (
          <div className="space-y-6">
            {/* Let's Connect - Simple Button */}
            <section className="bg-white rounded-3xl p-6 shadow-sm">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 bg-sky-50 rounded-xl">
                  <MessageCircle className="w-5 h-5 text-sky-600" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-stone-900">Let&apos;s Connect</h2>
                  <p className="text-stone-400 text-sm">Where ideas find their momentum</p>
                </div>
              </div>
              
              <p className="text-stone-500 text-sm mb-5">
                Business consultation, strategy discussion, or just a chat — let&apos;s explore what&apos;s possible.
              </p>
              
              <button
                onClick={handleLetsConnect}
                className="w-full py-4 bg-stone-900 text-white rounded-2xl hover:bg-stone-800 transition font-medium flex items-center justify-center gap-2"
              >
                Schedule a Conversation
                <ArrowRight className="w-4 h-4" />
              </button>
            </section>

            {/* Wellness Sessions Section */}
            {paidSessions.length > 0 && (
              <section className="bg-white rounded-3xl p-6 shadow-sm">
                <div className="flex items-center gap-3 mb-5">
                  <div className="p-2 bg-amber-50 rounded-xl">
                    <Sparkles className="w-5 h-5 text-amber-600" />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold text-stone-900">Wellness Sessions</h2>
                    <p className="text-stone-400 text-sm">Personal transformation & mindfulness</p>
                  </div>
                </div>
                
                <select
                  onChange={(e) => {
                    const program = paidSessions.find(p => p.id === e.target.value)
                    if (program) handleSelectProgram(program)
                  }}
                  className="w-full p-4 border border-stone-200 rounded-2xl text-stone-900 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 bg-stone-50 appearance-none cursor-pointer"
                  defaultValue=""
                >
                  <option value="" disabled>Select a session...</option>
                  {paidSessions.map((program) => (
                    <option key={program.id} value={program.id}>
                      {program.name} · {program.duration} min · ${program.price} {program.currency}
                    </option>
                  ))}
                </select>
                
                <p className="text-stone-400 text-sm mt-3 px-1">
                  One-on-one sessions for energy activation and mindfulness coaching.
                </p>
              </section>
            )}
          </div>
        )}

        {/* Step 2: Select Date & Time */}
        {step === 2 && (
          <div className="bg-white rounded-3xl shadow-sm p-6">
            <button onClick={() => { setStep(1); setSelectedProgram(null); setNextAvailable(null); }} className="text-stone-400 hover:text-stone-600 text-sm mb-6 flex items-center gap-1">
              ← Back
            </button>
            
            <div className="mb-6">
              <span className="inline-block px-3 py-1 bg-stone-100 text-stone-600 rounded-full text-sm font-medium">
                {selectedProgram?.isPaid ? selectedProgram?.name : "Let's Connect"} · {selectedProgram?.duration} min
              </span>
            </div>

            {/* Next Available Slot Indicator */}
            {nextAvailableLoading ? (
              <div className="mb-6 p-4 bg-sky-50 rounded-2xl flex items-center gap-3">
                <div className="animate-spin rounded-full h-5 w-5 border-2 border-sky-300 border-t-sky-600"></div>
                <span className="text-sky-700 text-sm">Finding next available slot...</span>
              </div>
            ) : nextAvailable && (
              <button
                onClick={() => {
                  setSelectedDate(nextAvailable.date)
                  // Time will be auto-selected after slots load
                  setTimeout(() => setSelectedTime(nextAvailable.time), 500)
                }}
                className="mb-6 w-full p-4 bg-emerald-50 hover:bg-emerald-100 rounded-2xl transition text-left border-2 border-emerald-200 hover:border-emerald-300"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-100 rounded-xl">
                    <Clock className="w-5 h-5 text-emerald-600" />
                  </div>
                  <div>
                    <div className="text-emerald-800 font-semibold text-sm">Next Available</div>
                    <div className="text-emerald-700">
                      {format(parseISO(nextAvailable.date), 'EEEE, MMM d')} at {nextAvailable.time}
                    </div>
                  </div>
                  <ArrowRight className="w-5 h-5 text-emerald-500 ml-auto" />
                </div>
              </button>
            )}
            
            <h2 className="text-xl font-semibold text-stone-900 mb-6">Pick a date & time</h2>
            
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-stone-600 mb-2">Date</label>
                <select
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full p-4 border border-stone-200 rounded-2xl focus:ring-2 focus:ring-stone-400 bg-stone-50"
                >
                  <option value="">Choose a date...</option>
                  {getDateOptions().map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-stone-600 mb-2">
                  Time <span className="text-stone-400 font-normal">({clientTimezone})</span>
                </label>
                {slotsLoading ? (
                  <div className="flex items-center justify-center h-24">
                    <div className="animate-spin rounded-full h-6 w-6 border-2 border-stone-300 border-t-stone-600"></div>
                  </div>
                ) : selectedDate ? (
                  availableSlots.length > 0 ? (
                    <div className="grid grid-cols-3 gap-2">
                      {availableSlots.map((slot) => (
                        <button
                          key={slot}
                          onClick={() => setSelectedTime(slot)}
                          className={`p-3 rounded-xl text-sm font-medium transition
                            ${selectedTime === slot 
                              ? 'bg-stone-900 text-white' 
                              : 'bg-stone-50 text-stone-700 hover:bg-stone-100'}`}
                        >
                          {slot}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-stone-400 text-center py-6 bg-stone-50 rounded-2xl">
                      No slots available for this date
                    </p>
                  )
                ) : (
                  <p className="text-stone-400 text-center py-6 bg-stone-50 rounded-2xl">
                    Select a date first
                  </p>
                )}
              </div>
            </div>

            <div className="mt-8">
              <button
                onClick={() => setStep(3)}
                disabled={!selectedDate || !selectedTime}
                className="w-full py-4 bg-stone-900 text-white rounded-2xl hover:bg-stone-800 disabled:opacity-40 disabled:cursor-not-allowed font-medium transition"
              >
                Continue
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Location & Details */}
        {step === 3 && (
          <div className="bg-white rounded-3xl shadow-sm p-6">
            <button onClick={() => setStep(2)} className="text-stone-400 hover:text-stone-600 text-sm mb-6 flex items-center gap-1">
              ← Back
            </button>
            
            <h2 className="text-xl font-semibold text-stone-900 mb-6">How should we meet?</h2>
            
            <div className="space-y-3 mb-6">
              {LOCATION_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setLocation(opt.value)}
                  className={`w-full p-4 rounded-2xl text-left transition border-2
                    ${location === opt.value 
                      ? 'border-stone-900 bg-stone-50' 
                      : 'border-stone-100 hover:border-stone-200'}`}
                >
                  <div className="font-medium text-stone-900">{opt.label}</div>
                  <div className="text-sm text-stone-400">{opt.description}</div>
                </button>
              ))}
            </div>

            {location === 'client_location' && (
              <div className="mb-6">
                <input
                  type="text"
                  value={locationDetails}
                  onChange={(e) => setLocationDetails(e.target.value)}
                  placeholder="Enter your suggested location..."
                  className="w-full p-4 border border-stone-200 rounded-2xl bg-stone-50"
                />
              </div>
            )}

            <div className="mb-6">
              <label className="block text-sm font-medium text-stone-600 mb-2">
                What&apos;s on your mind? <span className="text-stone-400 font-normal">(optional)</span>
              </label>
              <textarea
                value={agenda}
                onChange={(e) => setAgenda(e.target.value)}
                placeholder="Share what you'd like to discuss..."
                rows={3}
                className="w-full p-4 border border-stone-200 rounded-2xl bg-stone-50 resize-none"
              />
            </div>

            <button
              onClick={() => setStep(4)}
              disabled={!location || (location === 'client_location' && !locationDetails)}
              className="w-full py-4 bg-stone-900 text-white rounded-2xl hover:bg-stone-800 disabled:opacity-40 disabled:cursor-not-allowed font-medium transition"
            >
              Continue
            </button>
          </div>
        )}

        {/* Step 4: Contact Info */}
        {step === 4 && (
          <div className="bg-white rounded-3xl shadow-sm p-6">
            <button onClick={() => setStep(3)} className="text-stone-400 hover:text-stone-600 text-sm mb-6 flex items-center gap-1">
              ← Back
            </button>
            
            <h2 className="text-xl font-semibold text-stone-900 mb-6">Your details</h2>
            
            {error && (
              <div className="bg-red-50 text-red-700 px-4 py-3 rounded-2xl mb-6 text-sm">
                {error}
              </div>
            )}
            
            <div className="space-y-4 mb-6">
              <div>
                <label className="block text-sm font-medium text-stone-600 mb-2">
                  <User className="w-4 h-4 inline mr-1" /> Name
                </label>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="w-full p-4 border border-stone-200 rounded-2xl bg-stone-50"
                  placeholder="Your full name"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-stone-600 mb-2">
                  <Mail className="w-4 h-4 inline mr-1" /> Email
                </label>
                <input
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  className="w-full p-4 border border-stone-200 rounded-2xl bg-stone-50"
                  placeholder="you@example.com"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-stone-600 mb-2">
                  <Phone className="w-4 h-4 inline mr-1" /> Phone <span className="text-stone-400 font-normal">(optional)</span>
                </label>
                <input
                  type="tel"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  className="w-full p-4 border border-stone-200 rounded-2xl bg-stone-50"
                  placeholder="+1 (555) 000-0000"
                />
              </div>
            </div>

            {/* Summary */}
            <div className="p-5 bg-stone-50 rounded-2xl mb-6">
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-stone-500">{selectedProgram?.isPaid ? selectedProgram?.name : "Let's Connect"}</span>
                  <span className="text-stone-700">{selectedProgram?.duration} min</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">{selectedDate && format(parseISO(selectedDate), 'MMM d, yyyy')}</span>
                  <span className="text-stone-700">{selectedTime}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">Location</span>
                  <span className="text-stone-700">{LOCATION_OPTIONS.find(l => l.value === location)?.label}</span>
                </div>
                {selectedProgram?.isPaid && (
                  <div className="flex justify-between pt-2 border-t border-stone-200 mt-2">
                    <span className="text-stone-900 font-medium">Total</span>
                    <span className="font-semibold text-stone-900">${selectedProgram.price} {selectedProgram.currency}</span>
                  </div>
                )}
              </div>
            </div>

            <button
              onClick={handleSubmit}
              disabled={submitting || !clientName || !clientEmail}
              className="w-full py-4 bg-stone-900 text-white rounded-2xl hover:bg-stone-800 disabled:opacity-40 disabled:cursor-not-allowed font-medium transition"
            >
              {submitting ? 'Booking...' : selectedProgram?.isPaid ? `Pay $${selectedProgram.price} & Book` : 'Confirm Booking'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
