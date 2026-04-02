import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/db'

// GET all programs
export async function GET() {
  try {
    const programs = await prisma.program.findMany({
      orderBy: { createdAt: 'desc' }
    })
    return NextResponse.json(programs)
  } catch (error) {
    console.error('Error fetching programs:', error)
    return NextResponse.json({ error: 'Failed to fetch programs' }, { status: 500 })
  }
}

// POST create new program
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { name, description, duration, price, currency, isActive, isPaid } = body

    if (!name || !duration) {
      return NextResponse.json({ error: 'Name and duration are required' }, { status: 400 })
    }

    const program = await prisma.program.create({
      data: {
        name,
        description: description || null,
        duration: parseInt(duration),
        price: parseFloat(price) || 0,
        currency: currency || 'CAD',
        isActive: isActive !== false,
        isPaid: isPaid || false
      }
    })

    return NextResponse.json(program, { status: 201 })
  } catch (error) {
    console.error('Error creating program:', error)
    return NextResponse.json({ error: 'Failed to create program' }, { status: 500 })
  }
}
