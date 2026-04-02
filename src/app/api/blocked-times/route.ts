import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/db'
import { parseISO } from 'date-fns'

// GET all blocked times
export async function GET() {
  try {
    const blockedTimes = await prisma.blockedTime.findMany({
      orderBy: { startDate: 'asc' }
    })
    return NextResponse.json(blockedTimes)
  } catch (error) {
    console.error('Error fetching blocked times:', error)
    return NextResponse.json({ error: 'Failed to fetch blocked times' }, { status: 500 })
  }
}

// POST create new blocked time
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { startDate, endDate, reason, allDay } = body

    if (!startDate || !endDate) {
      return NextResponse.json(
        { error: 'Start date and end date are required' },
        { status: 400 }
      )
    }

    const blockedTime = await prisma.blockedTime.create({
      data: {
        startDate: parseISO(startDate),
        endDate: parseISO(endDate),
        reason: reason || null,
        allDay: allDay !== false
      }
    })

    return NextResponse.json(blockedTime, { status: 201 })
  } catch (error) {
    console.error('Error creating blocked time:', error)
    return NextResponse.json({ error: 'Failed to create blocked time' }, { status: 500 })
  }
}
