import { format, parseISO, addMinutes, startOfDay, endOfDay, addDays, isBefore, isAfter, setHours, setMinutes } from 'date-fns'
import { formatInTimeZone, toZonedTime, fromZonedTime } from 'date-fns-tz'

export const OWNER_TIMEZONE = 'America/Regina'

// Format date for display in a specific timezone
export function formatDateTime(date: Date | string, timezone: string): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  return formatInTimeZone(d, timezone, 'EEEE, MMMM d, yyyy \'at\' h:mm a')
}

// Format time only
export function formatTime(date: Date | string, timezone: string): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  return formatInTimeZone(d, timezone, 'h:mm a')
}

// Format date only
export function formatDate(date: Date | string, timezone: string): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  return formatInTimeZone(d, timezone, 'EEEE, MMMM d, yyyy')
}

// Parse a time string like "10:00" to hours and minutes
export function parseTimeString(time: string): { hours: number; minutes: number } {
  const [hours, minutes] = time.split(':').map(Number)
  return { hours, minutes }
}

// Convert local time to UTC
export function localToUTC(date: Date, timezone: string): Date {
  return fromZonedTime(date, timezone)
}

// Convert UTC to local time
export function utcToLocal(date: Date, timezone: string): Date {
  return toZonedTime(date, timezone)
}

// Get available time slots for a given date
export function generateTimeSlots(
  date: Date,
  availabilities: Array<{ dayOfWeek: number; startTime: string; endTime: string }>,
  duration: number,
  buffer: number,
  existingBookings: Array<{ scheduledAt: Date; duration: number }>,
  blockedTimes: Array<{ startDate: Date; endDate: Date; allDay: boolean }>,
  timezone: string = OWNER_TIMEZONE
): string[] {
  const dayOfWeek = date.getDay()
  const dayAvailabilities = availabilities.filter(a => a.dayOfWeek === dayOfWeek)
  
  if (dayAvailabilities.length === 0) return []
  
  const slots: string[] = []
  
  for (const availability of dayAvailabilities) {
    const { hours: startHour, minutes: startMin } = parseTimeString(availability.startTime)
    const { hours: endHour, minutes: endMin } = parseTimeString(availability.endTime)
    
    let current = setMinutes(setHours(date, startHour), startMin)
    const end = setMinutes(setHours(date, endHour), endMin)
    
    while (current < end) {
      const slotEnd = addMinutes(current, duration)
      
      // Check if slot fits within availability
      if (slotEnd > end) break
      
      // Check for conflicts with existing bookings (including buffer)
      const hasConflict = existingBookings.some(booking => {
        const bookingStart = new Date(booking.scheduledAt)
        const bookingEnd = addMinutes(bookingStart, booking.duration + buffer)
        const bookingStartWithBuffer = addMinutes(bookingStart, -buffer)
        
        return (current >= bookingStartWithBuffer && current < bookingEnd) ||
               (slotEnd > bookingStartWithBuffer && slotEnd <= bookingEnd)
      })
      
      // Check for blocked times
      const isBlocked = blockedTimes.some(blocked => {
        const blockStart = new Date(blocked.startDate)
        const blockEnd = new Date(blocked.endDate)
        
        return (current >= blockStart && current < blockEnd) ||
               (slotEnd > blockStart && slotEnd <= blockEnd) ||
               (current <= blockStart && slotEnd >= blockEnd)
      })
      
      if (!hasConflict && !isBlocked) {
        slots.push(formatInTimeZone(current, timezone, 'HH:mm'))
      }
      
      current = addMinutes(current, 30) // 30-minute slot increments
    }
  }
  
  return slots
}

// Generate ICS calendar file content
export function generateICS(booking: {
  id: string
  clientName: string
  clientEmail: string
  scheduledAt: Date
  duration: number
  location: string
  locationDetails?: string
  agenda?: string
  meetingLink?: string
}): string {
  const start = booking.scheduledAt
  const end = addMinutes(start, booking.duration)
  
  const formatICSDate = (d: Date) => format(d, "yyyyMMdd'T'HHmmss'Z'")
  
  const location = booking.location === 'google_meet' ? 'Google Meet' :
                   booking.location === 'zoho' ? 'Zoho Meeting' :
                   booking.location === 'studio' ? '1012 Willowgrove Crescent, Saskatoon, SK' :
                   booking.locationDetails || 'TBD'
  
  const description = [
    booking.agenda ? `Agenda: ${booking.agenda}` : '',
    booking.meetingLink ? `Meeting Link: ${booking.meetingLink}` : ''
  ].filter(Boolean).join('\\n')
  
  return `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Sukant Ratnakar//Booking System//EN
BEGIN:VEVENT
UID:${booking.id}@sukantratnakar.com
DTSTAMP:${formatICSDate(new Date())}
DTSTART:${formatICSDate(start)}
DTEND:${formatICSDate(end)}
SUMMARY:Meeting with Sukant Ratnakar
DESCRIPTION:${description}
LOCATION:${location}
STATUS:CONFIRMED
END:VEVENT
END:VCALENDAR`
}

// Generate Google Calendar URL
export function generateGoogleCalendarUrl(booking: {
  scheduledAt: Date
  duration: number
  location: string
  locationDetails?: string
  agenda?: string
  meetingLink?: string
}): string {
  const start = booking.scheduledAt
  const end = addMinutes(start, booking.duration)
  
  const formatGoogleDate = (d: Date) => format(d, "yyyyMMdd'T'HHmmss'Z'")
  
  const location = booking.location === 'google_meet' ? 'Google Meet' :
                   booking.location === 'zoho' ? 'Zoho Meeting' :
                   booking.location === 'studio' ? '1012 Willowgrove Crescent, Saskatoon, SK' :
                   booking.locationDetails || ''
  
  const details = [
    booking.agenda ? `Agenda: ${booking.agenda}` : '',
    booking.meetingLink ? `Meeting Link: ${booking.meetingLink}` : ''
  ].filter(Boolean).join('\n')
  
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: 'Meeting with Sukant Ratnakar',
    dates: `${formatGoogleDate(start)}/${formatGoogleDate(end)}`,
    details,
    location
  })
  
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

// Generate Outlook Calendar URL
export function generateOutlookCalendarUrl(booking: {
  scheduledAt: Date
  duration: number
  location: string
  locationDetails?: string
  agenda?: string
}): string {
  const start = booking.scheduledAt
  const end = addMinutes(start, booking.duration)
  
  const location = booking.location === 'google_meet' ? 'Google Meet' :
                   booking.location === 'zoho' ? 'Zoho Meeting' :
                   booking.location === 'studio' ? '1012 Willowgrove Crescent, Saskatoon, SK' :
                   booking.locationDetails || ''
  
  const params = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: 'Meeting with Sukant Ratnakar',
    startdt: start.toISOString(),
    enddt: end.toISOString(),
    body: booking.agenda || '',
    location
  })
  
  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`
}

// Validate email format
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  return emailRegex.test(email)
}

// Validate phone format (basic)
export function isValidPhone(phone: string): boolean {
  const phoneRegex = /^\+?[\d\s\-()]{10,}$/
  return phoneRegex.test(phone)
}

// Get client's timezone from browser
export function getClientTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone
}

// Location display names
export const LOCATION_OPTIONS = {
  google_meet: 'Google Meet',
  zoho: 'Zoho Meeting',
  studio: 'Studio (Saskatoon)',
  client_location: 'Client Suggested Location'
} as const

export type LocationType = keyof typeof LOCATION_OPTIONS
