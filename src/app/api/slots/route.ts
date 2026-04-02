import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/db'
import { parseISO, startOfDay, endOfDay, addHours, addDays, isBefore } from 'date-fns'
import { generateTimeSlots, OWNER_TIMEZONE } from '@/lib/utils'
import { toZonedTime } from 'date-fns-tz'

// GET available slots for a given date
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const dateStr = searchParams.get('date')
    const programId = searchParams.get('programId')
    const clientTimezone = searchParams.get('timezone') || OWNER_TIMEZONE

    if (!dateStr) {
      return NextResponse.json({ error: 'Date is required' }, { status: 400 })
    }

    // Parse the date in owner's timezone
    const requestedDate = parseISO(dateStr)
    const dateStart = startOfDay(requestedDate)
    const dateEnd = endOfDay(requestedDate)

    // Get settings
    const settings = await prisma.settings.findUnique({
      where: { id: 'main' }
    })

    const minAdvanceHours = settings?.minAdvanceHours || 6
    const bufferMinutes = settings?.bufferMinutes || 60
    const maxAdvanceDays = settings?.maxAdvanceDays || 60

    // Check if date is within booking window
    const now = new Date()
    const minBookingTime = addHours(now, minAdvanceHours)
    const maxBookingDate = addDays(now, maxAdvanceDays)

    if (isBefore(dateEnd, minBookingTime)) {
      return NextResponse.json({ slots: [], message: 'Date is too soon' })
    }

    if (isBefore(maxBookingDate, dateStart)) {
      return NextResponse.json({ slots: [], message: 'Date is too far in the future' })
    }

    // Get program duration (default to 60 if not specified)
    let duration = 60
    if (programId) {
      const program = await prisma.program.findUnique({
        where: { id: programId }
      })
      if (program) {
        duration = program.duration
      }
    }

    // Get availability for this day of week
    const availabilities = await prisma.availability.findMany({
      where: {
        isActive: true
      }
    })

    // Get existing bookings for this date
    const existingBookings = await prisma.booking.findMany({
      where: {
        scheduledAt: {
          gte: dateStart,
          lte: dateEnd
        },
        status: {
          in: ['confirmed', 'pending']
        }
      },
      select: {
        scheduledAt: true,
        duration: true
      }
    })

    // Get blocked times that overlap with this date
    const blockedTimes = await prisma.blockedTime.findMany({
      where: {
        OR: [
          {
            startDate: { lte: dateEnd },
            endDate: { gte: dateStart }
          }
        ]
      }
    })

    // Generate available slots
    const slots = generateTimeSlots(
      dateStart,
      availabilities.map(a => ({
        dayOfWeek: a.dayOfWeek,
        startTime: a.startTime,
        endTime: a.endTime
      })),
      duration,
      bufferMinutes,
      existingBookings.map(b => ({
        scheduledAt: b.scheduledAt,
        duration: b.duration
      })),
      blockedTimes.map(b => ({
        startDate: b.startDate,
        endDate: b.endDate,
        allDay: b.allDay
      })),
      OWNER_TIMEZONE
    )

    // Filter out slots that don't meet minimum advance time
    const filteredSlots = slots.filter(slot => {
      const [hours, minutes] = slot.split(':').map(Number)
      const slotDate = new Date(dateStart)
      slotDate.setHours(hours, minutes, 0, 0)
      return !isBefore(slotDate, minBookingTime)
    })

    return NextResponse.json({
      date: dateStr,
      slots: filteredSlots,
      duration,
      timezone: OWNER_TIMEZONE
    })
  } catch (error) {
    console.error('Error fetching slots:', error)
    return NextResponse.json({ error: 'Failed to fetch slots' }, { status: 500 })
  }
}
