import 'dotenv/config'
import { initTelegramBot, sendReminder } from './lib/telegram'
import { initEmail, sendReminderEmail } from './lib/email'
import prisma from './lib/db'
import { addMinutes } from 'date-fns'

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN
const RESEND_API_KEY = process.env.RESEND_API_KEY

// Initialize services
if (BOT_TOKEN) {
  console.log('Starting Telegram bot...')
  initTelegramBot(BOT_TOKEN)
} else {
  console.log('TELEGRAM_BOT_TOKEN not set - Telegram bot disabled')
}

if (RESEND_API_KEY) {
  console.log('Email service initialized')
  initEmail(RESEND_API_KEY)
} else {
  console.log('RESEND_API_KEY not set - Email reminders disabled')
}

// Reminder check every minute
setInterval(async () => {
  try {
    const now = new Date()
    const reminderWindow = {
      start: addMinutes(now, 29),
      end: addMinutes(now, 31)
    }

    // Find bookings that need reminders (30 min before)
    const bookings = await prisma.booking.findMany({
      where: {
        status: 'confirmed',
        scheduledAt: {
          gte: reminderWindow.start,
          lte: reminderWindow.end
        },
        OR: [
          { reminderTelegram: true },
          { reminderEmail: true }
        ]
      },
      include: {
        program: true,
        remindersSent: true
      }
    })

    for (const booking of bookings) {
      // Check if Telegram reminder already sent
      const telegramSent = booking.remindersSent.some(r => r.channel === 'telegram')
      if (!telegramSent && booking.telegramChatId) {
        console.log(`Sending Telegram reminder for booking ${booking.id}`)
        await sendReminder({
          id: booking.id,
          clientName: booking.clientName,
          scheduledAt: booking.scheduledAt,
          duration: booking.duration,
          location: booking.location,
          meetingLink: booking.meetingLink,
          telegramChatId: booking.telegramChatId,
          program: booking.program
        })
      }

      // Check if email reminder already sent
      const emailSent = booking.remindersSent.some(r => r.channel === 'email')
      if (!emailSent && booking.reminderEmail) {
        console.log(`Sending email reminder for booking ${booking.id}`)
        await sendReminderEmail({
          id: booking.id,
          clientName: booking.clientName,
          clientEmail: booking.clientEmail,
          scheduledAt: booking.scheduledAt,
          duration: booking.duration,
          location: booking.location,
          meetingLink: booking.meetingLink,
          program: booking.program
        })
      }
    }
  } catch (error) {
    console.error('Error checking reminders:', error)
  }
}, 60000) // Check every minute

console.log('Reminder service running. Press Ctrl+C to stop.')
