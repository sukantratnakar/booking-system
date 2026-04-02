import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('Seeding database...')

  // Create default settings
  await prisma.settings.upsert({
    where: { id: 'main' },
    update: {},
    create: {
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
  console.log('✓ Settings created')

  // Create programs
  const programs = [
    {
      name: 'Business Consultation',
      description: 'One-on-one business development and consulting session',
      duration: 60,
      price: 0,
      isPaid: false,
      isActive: true
    },
    {
      name: 'Client Service Meeting',
      description: 'Follow-up meeting for existing clients',
      duration: 30,
      price: 0,
      isPaid: false,
      isActive: true
    },
    {
      name: 'Strategy Session',
      description: 'In-depth strategy and planning session',
      duration: 45,
      price: 0,
      isPaid: false,
      isActive: true
    },
    {
      name: 'Energy Activation',
      description: 'One-on-one energy activation session',
      duration: 45,
      price: 90,
      isPaid: true,
      isActive: true
    },
    {
      name: 'OmniMeta Mindfulness',
      description: 'Personalized mindfulness coaching session',
      duration: 45,
      price: 90,
      isPaid: true,
      isActive: true
    }
  ]

  for (const program of programs) {
    await prisma.program.upsert({
      where: { id: program.name.toLowerCase().replace(/\s+/g, '-') },
      update: program,
      create: {
        id: program.name.toLowerCase().replace(/\s+/g, '-'),
        ...program
      }
    })
  }
  console.log('✓ Programs created')

  // Create default availability (Mon-Fri 10 AM - 3:30 PM, 7 PM - 9 PM)
  const existingAvailability = await prisma.availability.count()
  
  if (existingAvailability === 0) {
    for (let day = 1; day <= 5; day++) {
      // Morning slot
      await prisma.availability.create({
        data: {
          dayOfWeek: day,
          startTime: '10:00',
          endTime: '15:30',
          isActive: true
        }
      })
      // Evening slot
      await prisma.availability.create({
        data: {
          dayOfWeek: day,
          startTime: '19:00',
          endTime: '21:00',
          isActive: true
        }
      })
    }
    console.log('✓ Default availability created')
  } else {
    console.log('✓ Availability already exists, skipping')
  }

  console.log('✓ Seeding complete!')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
