import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/db'

// GET all availability slots
export async function GET() {
  try {
    const availability = await prisma.availability.findMany({
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }]
    })
    return NextResponse.json(availability)
  } catch (error) {
    console.error('Error fetching availability:', error)
    return NextResponse.json({ error: 'Failed to fetch availability' }, { status: 500 })
  }
}

// POST create new availability slot
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { dayOfWeek, startTime, endTime, isActive } = body

    if (dayOfWeek === undefined || !startTime || !endTime) {
      return NextResponse.json(
        { error: 'Day of week, start time, and end time are required' },
        { status: 400 }
      )
    }

    const availability = await prisma.availability.create({
      data: {
        dayOfWeek: parseInt(dayOfWeek),
        startTime,
        endTime,
        isActive: isActive !== false
      }
    })

    return NextResponse.json(availability, { status: 201 })
  } catch (error) {
    console.error('Error creating availability:', error)
    return NextResponse.json({ error: 'Failed to create availability' }, { status: 500 })
  }
}

// DELETE all availability (for bulk reset)
export async function DELETE() {
  try {
    await prisma.availability.deleteMany()
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting availability:', error)
    return NextResponse.json({ error: 'Failed to delete availability' }, { status: 500 })
  }
}
