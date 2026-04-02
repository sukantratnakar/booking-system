import TelegramBot from 'node-telegram-bot-api'
import prisma from './db'
import { format, parseISO, addMinutes } from 'date-fns'
import { formatInTimeZone } from 'date-fns-tz'

const OWNER_TIMEZONE = 'America/Regina'
const OWNER_CHAT_ID = process.env.OWNER_TELEGRAM_CHAT_ID || ''

let bot: TelegramBot | null = null

// User session state for booking flow
interface UserSession {
  step: 'start' | 'select_program' | 'select_date' | 'select_time' | 'enter_name' | 'enter_email' | 'enter_phone' | 'enter_agenda' | 'confirm'
  programId?: string
  programName?: string
  date?: string
  time?: string
  name?: string
  email?: string
  phone?: string
  agenda?: string
}

const sessions: Map<number, UserSession> = new Map()

export function initTelegramBot(token: string): TelegramBot {
  if (bot) return bot

  bot = new TelegramBot(token, { polling: true })

  // Start command
  bot.onText(/\/start/, async (msg) => {
    const chatId = msg.chat.id
    sessions.set(chatId, { step: 'start' })

    await bot!.sendMessage(chatId, 
      `👋 Welcome! I'm Sukant's booking assistant.\n\n` +
      `I can help you:\n` +
      `📅 /book - Schedule a meeting\n` +
      `❓ /help - Get help\n` +
      `📞 /contact - Contact information\n\n` +
      `What would you like to do?`
    )
  })

  // Book command
  bot.onText(/\/book/, async (msg) => {
    const chatId = msg.chat.id
    await startBookingFlow(chatId)
  })

  // Help command
  bot.onText(/\/help/, async (msg) => {
    const chatId = msg.chat.id
    await bot!.sendMessage(chatId,
      `📚 *Help*\n\n` +
      `Available commands:\n` +
      `/book - Start booking a meeting\n` +
      `/cancel - Cancel current booking flow\n` +
      `/contact - Get contact information\n` +
      `/website - Visit booking website\n\n` +
      `You can also book directly at:\nhttps://book.sukantratnakar.com`,
      { parse_mode: 'Markdown' }
    )
  })

  // Contact command
  bot.onText(/\/contact/, async (msg) => {
    const chatId = msg.chat.id
    await bot!.sendMessage(chatId,
      `📞 *Contact Information*\n\n` +
      `Website: https://book.sukantratnakar.com\n` +
      `Email: Contact via website\n\n` +
      `Or use /book to schedule a meeting directly!`,
      { parse_mode: 'Markdown' }
    )
  })

  // Cancel command
  bot.onText(/\/cancel/, async (msg) => {
    const chatId = msg.chat.id
    sessions.delete(chatId)
    await bot!.sendMessage(chatId, '❌ Booking cancelled. Use /book to start again.')
  })

  // Handle callback queries (button clicks)
  bot.on('callback_query', async (query) => {
    if (!query.message || !query.data) return
    
    const chatId = query.message.chat.id
    const data = query.data

    await bot!.answerCallbackQuery(query.id)
    await handleCallbackQuery(chatId, data)
  })

  // Handle text messages for booking flow
  bot.on('message', async (msg) => {
    if (!msg.text || msg.text.startsWith('/')) return
    
    const chatId = msg.chat.id
    const session = sessions.get(chatId)
    
    if (!session) return
    
    await handleTextInput(chatId, msg.text, session)
  })

  console.log('Telegram bot started')
  return bot
}

async function startBookingFlow(chatId: number) {
  try {
    // Get active programs
    const programs = await prisma.program.findMany({
      where: { isActive: true },
      orderBy: { price: 'asc' }
    })

    if (programs.length === 0) {
      await bot!.sendMessage(chatId, 'Sorry, no services are currently available. Please try again later.')
      return
    }

    sessions.set(chatId, { step: 'select_program' })

    const keyboard = programs.map(p => [{
      text: `${p.name} (${p.duration}min) ${p.isPaid ? `- $${p.price}` : '- Free'}`,
      callback_data: `program_${p.id}`
    }])

    await bot!.sendMessage(chatId, 
      '📋 *Select a Service*\n\nChoose the type of meeting you\'d like to book:',
      {
        parse_mode: 'Markdown',
        reply_markup: { inline_keyboard: keyboard }
      }
    )
  } catch (error) {
    console.error('Error starting booking flow:', error)
    await bot!.sendMessage(chatId, 'Sorry, something went wrong. Please try again or visit https://book.sukantratnakar.com')
  }
}

async function handleCallbackQuery(chatId: number, data: string) {
  const session = sessions.get(chatId)
  if (!session) {
    await bot!.sendMessage(chatId, 'Session expired. Use /book to start again.')
    return
  }

  try {
    // Program selection
    if (data.startsWith('program_')) {
      const programId = data.replace('program_', '')
      const program = await prisma.program.findUnique({ where: { id: programId } })
      
      if (!program) {
        await bot!.sendMessage(chatId, 'Program not found. Please try again.')
        return
      }

      session.programId = programId
      session.programName = program.name
      session.step = 'select_date'
      sessions.set(chatId, session)

      // Generate next 7 available dates
      const dates = await getAvailableDates(programId, 7)
      
      if (dates.length === 0) {
        await bot!.sendMessage(chatId, 'Sorry, no availability in the next 7 days. Please visit https://book.sukantratnakar.com for more options.')
        return
      }

      const keyboard = dates.map(d => [{
        text: d.label,
        callback_data: `date_${d.value}`
      }])

      await bot!.sendMessage(chatId,
        `✅ *${program.name}*\n${program.duration} minutes ${program.isPaid ? `• $${program.price} CAD` : '• Free'}\n\n📅 Select a date:`,
        {
          parse_mode: 'Markdown',
          reply_markup: { inline_keyboard: keyboard }
        }
      )
    }

    // Date selection
    else if (data.startsWith('date_')) {
      const dateStr = data.replace('date_', '')
      session.date = dateStr
      session.step = 'select_time'
      sessions.set(chatId, session)

      // Get available time slots
      const slots = await getAvailableSlots(dateStr, session.programId!)
      
      if (slots.length === 0) {
        await bot!.sendMessage(chatId, 'No available times for this date. Please select another date.')
        session.step = 'select_date'
        return
      }

      // Group slots into rows of 3
      const keyboard: Array<Array<{text: string, callback_data: string}>> = []
      for (let i = 0; i < slots.length; i += 3) {
        keyboard.push(slots.slice(i, i + 3).map(s => ({
          text: s.label,
          callback_data: `time_${s.value}`
        })))
      }

      const dateLabel = format(parseISO(dateStr), 'EEEE, MMMM d')
      await bot!.sendMessage(chatId,
        `📅 *${dateLabel}*\n\n⏰ Select a time (Saskatoon time):`,
        {
          parse_mode: 'Markdown',
          reply_markup: { inline_keyboard: keyboard }
        }
      )
    }

    // Time selection
    else if (data.startsWith('time_')) {
      const time = data.replace('time_', '')
      session.time = time
      session.step = 'enter_name'
      sessions.set(chatId, session)

      await bot!.sendMessage(chatId,
        '👤 *Your Information*\n\nPlease enter your full name:',
        { parse_mode: 'Markdown' }
      )
    }

    // Confirmation
    else if (data === 'confirm_booking') {
      await createBooking(chatId, session)
    }

    else if (data === 'cancel_booking') {
      sessions.delete(chatId)
      await bot!.sendMessage(chatId, '❌ Booking cancelled. Use /book to start again.')
    }

  } catch (error) {
    console.error('Error handling callback:', error)
    await bot!.sendMessage(chatId, 'Something went wrong. Please try again or visit https://book.sukantratnakar.com')
  }
}

async function handleTextInput(chatId: number, text: string, session: UserSession) {
  try {
    switch (session.step) {
      case 'enter_name':
        if (text.length < 2) {
          await bot!.sendMessage(chatId, 'Please enter a valid name.')
          return
        }
        session.name = text
        session.step = 'enter_email'
        sessions.set(chatId, session)
        await bot!.sendMessage(chatId, '📧 Please enter your email address:')
        break

      case 'enter_email':
        if (!isValidEmail(text)) {
          await bot!.sendMessage(chatId, 'Please enter a valid email address.')
          return
        }
        session.email = text
        session.step = 'enter_agenda'
        sessions.set(chatId, session)
        await bot!.sendMessage(chatId, 
          '📝 What would you like to discuss? (optional)\n\nType your agenda or send "skip" to continue:'
        )
        break

      case 'enter_agenda':
        session.agenda = text.toLowerCase() === 'skip' ? '' : text
        session.step = 'confirm'
        sessions.set(chatId, session)
        
        // Show confirmation
        const dateLabel = format(parseISO(session.date!), 'EEEE, MMMM d, yyyy')
        const confirmMsg = 
          `📋 *Booking Summary*\n\n` +
          `📌 Service: ${session.programName}\n` +
          `📅 Date: ${dateLabel}\n` +
          `⏰ Time: ${session.time} (Saskatoon)\n` +
          `👤 Name: ${session.name}\n` +
          `📧 Email: ${session.email}\n` +
          (session.agenda ? `📝 Agenda: ${session.agenda}\n` : '') +
          `\n✅ Confirm this booking?`

        await bot!.sendMessage(chatId, confirmMsg, {
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [
              [
                { text: '✅ Confirm', callback_data: 'confirm_booking' },
                { text: '❌ Cancel', callback_data: 'cancel_booking' }
              ]
            ]
          }
        })
        break
    }
  } catch (error) {
    console.error('Error handling text input:', error)
    await bot!.sendMessage(chatId, 'Something went wrong. Please try again.')
  }
}

async function createBooking(chatId: number, session: UserSession) {
  try {
    const program = await prisma.program.findUnique({
      where: { id: session.programId }
    })

    if (!program) {
      await bot!.sendMessage(chatId, 'Program not found. Please try again.')
      return
    }

    // Create the booking
    const scheduledAt = new Date(`${session.date}T${session.time}:00`)
    
    const booking = await prisma.booking.create({
      data: {
        programId: session.programId!,
        clientName: session.name!,
        clientEmail: session.email!,
        clientTimezone: OWNER_TIMEZONE,
        scheduledAt,
        duration: program.duration,
        location: 'google_meet', // Default to Google Meet for Telegram bookings
        agenda: session.agenda || null,
        amount: program.price,
        currency: program.currency,
        paymentStatus: program.isPaid ? 'pending' : 'none',
        status: program.isPaid ? 'pending' : 'confirmed',
        reminderEmail: true,
        reminderTelegram: true,
        telegramChatId: chatId.toString()
      },
      include: { program: true }
    })

    // Clear session
    sessions.delete(chatId)

    // Send confirmation to client
    const dateLabel = formatInTimeZone(scheduledAt, OWNER_TIMEZONE, 'EEEE, MMMM d, yyyy')
    const timeLabel = formatInTimeZone(scheduledAt, OWNER_TIMEZONE, 'h:mm a')

    let confirmationMsg = 
      `🎉 *Booking Confirmed!*\n\n` +
      `📌 ${booking.program.name}\n` +
      `📅 ${dateLabel}\n` +
      `⏰ ${timeLabel} (Saskatoon time)\n` +
      `📍 Google Meet (link will be sent)\n\n`

    if (program.isPaid) {
      confirmationMsg += 
        `💳 *Payment Required*\n` +
        `Amount: $${program.price} CAD\n` +
        `Please complete payment at:\nhttps://book.sukantratnakar.com/checkout/${booking.id}\n\n`
    }

    confirmationMsg += 
      `You'll receive a reminder 30 minutes before the meeting.\n\n` +
      `Thank you for booking! 🙏`

    await bot!.sendMessage(chatId, confirmationMsg, { parse_mode: 'Markdown' })

    // Notify owner
    await notifyOwnerNewBooking(booking)

  } catch (error) {
    console.error('Error creating booking:', error)
    await bot!.sendMessage(chatId, 'Failed to create booking. Please try again or visit https://book.sukantratnakar.com')
  }
}

// Helper functions
async function getAvailableDates(programId: string, days: number): Promise<Array<{label: string, value: string}>> {
  const dates: Array<{label: string, value: string}> = []
  const today = new Date()
  
  for (let i = 1; i <= 14 && dates.length < days; i++) {
    const date = new Date(today)
    date.setDate(date.getDate() + i)
    
    const dateStr = format(date, 'yyyy-MM-dd')
    const slots = await getAvailableSlots(dateStr, programId)
    
    if (slots.length > 0) {
      dates.push({
        label: format(date, 'EEE, MMM d'),
        value: dateStr
      })
    }
  }
  
  return dates
}

async function getAvailableSlots(dateStr: string, programId: string): Promise<Array<{label: string, value: string}>> {
  try {
    // This would ideally call the /api/slots endpoint, but for simplicity we'll do a basic check
    const date = parseISO(dateStr)
    const dayOfWeek = date.getDay()
    
    const availabilities = await prisma.availability.findMany({
      where: { dayOfWeek, isActive: true }
    })
    
    if (availabilities.length === 0) return []
    
    const program = await prisma.program.findUnique({ where: { id: programId } })
    if (!program) return []
    
    const slots: Array<{label: string, value: string}> = []
    
    for (const avail of availabilities) {
      const [startHour, startMin] = avail.startTime.split(':').map(Number)
      const [endHour, endMin] = avail.endTime.split(':').map(Number)
      
      let currentHour = startHour
      let currentMin = startMin
      
      while (currentHour < endHour || (currentHour === endHour && currentMin < endMin)) {
        const time = `${currentHour.toString().padStart(2, '0')}:${currentMin.toString().padStart(2, '0')}`
        const period = currentHour >= 12 ? 'PM' : 'AM'
        const hour12 = currentHour % 12 || 12
        
        slots.push({
          label: `${hour12}:${currentMin.toString().padStart(2, '0')} ${period}`,
          value: time
        })
        
        currentMin += 30
        if (currentMin >= 60) {
          currentMin = 0
          currentHour++
        }
      }
    }
    
    return slots
  } catch (error) {
    console.error('Error getting slots:', error)
    return []
  }
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

// Notification functions
export async function notifyOwnerNewBooking(booking: {
  id: string
  clientName: string
  clientEmail: string
  scheduledAt: Date
  program: { name: string; isPaid: boolean; price: number }
  agenda?: string | null
}) {
  if (!bot || !OWNER_CHAT_ID) return

  try {
    const dateLabel = formatInTimeZone(booking.scheduledAt, OWNER_TIMEZONE, 'EEEE, MMMM d, yyyy')
    const timeLabel = formatInTimeZone(booking.scheduledAt, OWNER_TIMEZONE, 'h:mm a')

    const msg = 
      `📅 *New Booking*\n\n` +
      `👤 ${booking.clientName}\n` +
      `📧 ${booking.clientEmail}\n` +
      `📌 ${booking.program.name}\n` +
      `📅 ${dateLabel} at ${timeLabel}\n` +
      (booking.program.isPaid ? `💰 $${booking.program.price} CAD (pending)\n` : '') +
      (booking.agenda ? `📝 ${booking.agenda}\n` : '') +
      `\n🔗 https://book.sukantratnakar.com/admin/bookings`

    await bot.sendMessage(OWNER_CHAT_ID, msg, { parse_mode: 'Markdown' })
  } catch (error) {
    console.error('Error notifying owner:', error)
  }
}

export async function sendReminder(booking: {
  id: string
  clientName: string
  scheduledAt: Date
  duration: number
  location: string
  meetingLink?: string | null
  telegramChatId?: string | null
  program: { name: string }
}) {
  if (!bot || !booking.telegramChatId) return

  try {
    const timeLabel = formatInTimeZone(booking.scheduledAt, OWNER_TIMEZONE, 'h:mm a')
    
    const msg = 
      `⏰ *Reminder: Meeting in 30 minutes*\n\n` +
      `📌 ${booking.program.name}\n` +
      `⏰ ${timeLabel} (Saskatoon time)\n` +
      `📍 ${booking.location === 'google_meet' ? 'Google Meet' : booking.location}\n` +
      (booking.meetingLink ? `🔗 ${booking.meetingLink}\n` : '') +
      `\nSee you soon! 🙌`

    await bot.sendMessage(booking.telegramChatId, msg, { parse_mode: 'Markdown' })

    // Record that reminder was sent
    await prisma.reminder.create({
      data: {
        bookingId: booking.id,
        channel: 'telegram',
        success: true
      }
    })
  } catch (error) {
    console.error('Error sending reminder:', error)
  }
}

export function getBot(): TelegramBot | null {
  return bot
}
