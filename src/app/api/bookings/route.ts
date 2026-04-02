import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/db'
import { parseISO, addHours, addDays, startOfDay, endOfDay, isBefore } from 'date-fns'
import { isValidEmail, isValidPhone, OWNER_TIMEZONE } from '@/lib/utils'

// GET all bookings (for admin)
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const upcoming = searchParams.get('upcoming') === 'true'

    const where: Record<string, unknown> = {}
    
    if (status) {
      where.status = status
    }
    
    if (upcoming) {
      where.scheduledAt = { gte: new Date() }
      where.status = { in: ['confirmed', 'pending'] }
    }

    const bookings = await prisma.booking.findMany({
      where,
      include: {
        program: true
      },
      orderBy: { scheduledAt: 'asc' }
    })

    return NextResponse.json(bookings)
  } catch (error) {
    console.error('Error fetching bookings:', error)
    return NextResponse.json({ error: 'Failed to fetch bookings' }, { status: 500 })
  }
}

// POST create new booking
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const {
      programId,
      clientName,
      clientEmail,
      clientPhone,
      clientTimezone,
      scheduledAt,
      location,
      locationDetails,
      agenda,
      reminderEmail,
      reminderTelegram,
      reminderWhatsapp,
      telegramChatId,
      whatsappNumber
    } = body

    // Validation
    if (!programId || !clientName || !clientEmail || !scheduledAt || !location) {
      return NextResponse.json(
        { error: 'Program, name, email, scheduled time, and location are required' },
        { status: 400 }
      )
    }

    if (!isValidEmail(clientEmail)) {
      return NextResponse.json({ error: 'Invalid email address' }, { status: 400 })
    }

    if (clientPhone && !isValidPhone(clientPhone)) {
      return NextResponse.json({ error: 'Invalid phone number' }, { status: 400 })
    }

    // Get program
    const program = await prisma.program.findUnique({
      where: { id: programId }
    })

    if (!program) {
      return NextResponse.json({ error: 'Program not found' }, { status: 404 })
    }

    if (!program.isActive) {
      return NextResponse.json({ error: 'Program is not available' }, { status: 400 })
    }

    // Get settings
    const settings = await prisma.settings.findUnique({
      where: { id: 'main' }
    })

    const minAdvanceHours = settings?.minAdvanceHours || 6
    const maxAdvanceDays = settings?.maxAdvanceDays || 60
    const maxBookingsPerDay = settings?.maxBookingsPerDay || 3

    // Parse scheduled time
    const scheduledDate = parseISO(scheduledAt)
    const now = new Date()

    // Check minimum advance time
    if (isBefore(scheduledDate, addHours(now, minAdvanceHours))) {
      return NextResponse.json(
        { error: `Bookings must be made at least ${minAdvanceHours} hours in advance` },
        { status: 400 }
      )
    }

    // Check maximum advance days
    if (isBefore(addDays(now, maxAdvanceDays), scheduledDate)) {
      return NextResponse.json(
        { error: `Bookings can only be made up to ${maxAdvanceDays} days in advance` },
        { status: 400 }
      )
    }

    // Check daily booking limit for this client
    const dayStart = startOfDay(scheduledDate)
    const dayEnd = endOfDay(scheduledDate)

    const clientBookingsToday = await prisma.booking.count({
      where: {
        clientEmail,
        scheduledAt: {
          gte: dayStart,
          lte: dayEnd
        },
        status: { in: ['confirmed', 'pending'] }
      }
    })

    if (clientBookingsToday >= maxBookingsPerDay) {
      return NextResponse.json(
        { error: `Maximum ${maxBookingsPerDay} bookings per day allowed` },
        { status: 400 }
      )
    }

    // Check for conflicting bookings
    const bufferMinutes = settings?.bufferMinutes || 60
    const conflictCheck = await prisma.booking.findFirst({
      where: {
        scheduledAt: scheduledDate,
        status: { in: ['confirmed', 'pending'] }
      }
    })

    if (conflictCheck) {
      return NextResponse.json(
        { error: 'This time slot is no longer available' },
        { status: 409 }
      )
    }

    // Determine payment status
    const paymentStatus = program.isPaid ? 'pending' : 'none'
    const bookingStatus = program.isPaid ? 'pending' : 'confirmed'

    // Create booking
    const booking = await prisma.booking.create({
      data: {
        programId,
        clientName,
        clientEmail,
        clientPhone: clientPhone || null,
        clientTimezone: clientTimezone || 'America/Regina',
        scheduledAt: scheduledDate,
        duration: program.duration,
        location,
        locationDetails: locationDetails || null,
        agenda: agenda || null,
        amount: program.price,
        currency: program.currency,
        paymentStatus,
        status: bookingStatus,
        reminderEmail: reminderEmail !== false,
        reminderTelegram: reminderTelegram || false,
        reminderWhatsapp: reminderWhatsapp || false,
        telegramChatId: telegramChatId || null,
        whatsappNumber: whatsappNumber || null
      },
      include: {
        program: true
      }
    })

    // TODO: Send confirmation email
    // TODO: Schedule reminders

    return NextResponse.json(booking, { status: 201 })
  } catch (error) {
    console.error('Error creating booking:', error)
    return NextResponse.json({ error: 'Failed to create booking' }, { status: 500 })
  }
}
