import { NextRequest, NextResponse } from 'next/server'
import prisma from '@/lib/db'

// GET settings
export async function GET() {
  try {
    let settings = await prisma.settings.findUnique({
      where: { id: 'main' }
    })

    // Create default settings if not exists
    if (!settings) {
      settings = await prisma.settings.create({
        data: {
          id: 'main',
          businessName: 'Sukant Ratnakar',
          businessEmail: '',
          businessPhone: '+1 236-304-5107',
          timezone: 'America/Regina',
          maxBookingsPerDay: 3,
          minAdvanceHours: 6,
          maxAdvanceDays: 60,
          bufferMinutes: 60,
          defaultReminderMinutes: 30,
          studioAddress: '1012 Willowgrove Crescent, Saskatoon, Canada, SK S7W0H7'
        }
      })
    }

    // Don't send sensitive keys to client
    const safeSettings = {
      ...settings,
      stripeSecretKey: settings.stripeSecretKey ? '***configured***' : null,
      emailApiKey: settings.emailApiKey ? '***configured***' : null,
      telegramBotToken: settings.telegramBotToken ? '***configured***' : null
    }

    return NextResponse.json(safeSettings)
  } catch (error) {
    console.error('Error fetching settings:', error)
    return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 })
  }
}

// PUT update settings
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    
    // Build update data, only including fields that are provided
    const updateData: Record<string, unknown> = {}
    
    const allowedFields = [
      'businessName',
      'businessEmail',
      'businessPhone',
      'timezone',
      'maxBookingsPerDay',
      'minAdvanceHours',
      'maxAdvanceDays',
      'bufferMinutes',
      'defaultReminderMinutes',
      'studioAddress',
      'stripeSecretKey',
      'stripePublishableKey',
      'telegramBotToken',
      'emailFromAddress',
      'emailApiKey'
    ]

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updateData[field] = body[field]
      }
    }

    const settings = await prisma.settings.upsert({
      where: { id: 'main' },
      update: updateData,
      create: {
        id: 'main',
        ...updateData
      }
    })

    return NextResponse.json(settings)
  } catch (error) {
    console.error('Error updating settings:', error)
    return NextResponse.json({ error: 'Failed to update settings' }, { status: 500 })
  }
}
