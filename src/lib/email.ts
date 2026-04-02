import { Resend } from 'resend'
import prisma from './db'
import { format } from 'date-fns'
import { formatInTimeZone } from 'date-fns-tz'

const OWNER_TIMEZONE = 'America/Regina'

let resend: Resend | null = null

export function initEmail(apiKey: string): Resend {
  resend = new Resend(apiKey)
  return resend
}

export async function sendBookingConfirmation(booking: {
  id: string
  clientName: string
  clientEmail: string
  scheduledAt: Date
  duration: number
  location: string
  locationDetails?: string | null
  agenda?: string | null
  meetingLink?: string | null
  program: { name: string; isPaid: boolean; price: number }
}) {
  if (!resend) {
    console.error('Email not configured')
    return
  }

  const settings = await prisma.settings.findUnique({ where: { id: 'main' } })
  const fromEmail = settings?.emailFromAddress || 'bookings@sukantratnakar.com'

  const dateLabel = formatInTimeZone(booking.scheduledAt, booking.location === 'studio' ? OWNER_TIMEZONE : OWNER_TIMEZONE, 'EEEE, MMMM d, yyyy')
  const timeLabel = formatInTimeZone(booking.scheduledAt, OWNER_TIMEZONE, 'h:mm a')

  const locationText = booking.location === 'google_meet' ? 'Google Meet (link will be sent)' :
                       booking.location === 'zoho' ? 'Zoho Meeting' :
                       booking.location === 'studio' ? `Studio: ${settings?.studioAddress || '1012 Willowgrove Crescent, Saskatoon'}` :
                       booking.locationDetails || 'TBD'

  try {
    await resend.emails.send({
      from: `Sukant Ratnakar <${fromEmail}>`,
      to: booking.clientEmail,
      subject: `Booking Confirmed: ${booking.program.name} on ${dateLabel}`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #1a1a1a; margin-bottom: 24px;">Booking Confirmed! ✅</h1>
          
          <p style="color: #666; font-size: 16px;">Hi ${booking.clientName},</p>
          
          <p style="color: #666; font-size: 16px;">Your meeting has been confirmed. Here are the details:</p>
          
          <div style="background: #f5f5f5; border-radius: 12px; padding: 24px; margin: 24px 0;">
            <p style="margin: 0 0 12px 0;"><strong>📌 Service:</strong> ${booking.program.name}</p>
            <p style="margin: 0 0 12px 0;"><strong>📅 Date:</strong> ${dateLabel}</p>
            <p style="margin: 0 0 12px 0;"><strong>⏰ Time:</strong> ${timeLabel} (Saskatoon time)</p>
            <p style="margin: 0 0 12px 0;"><strong>⏱️ Duration:</strong> ${booking.duration} minutes</p>
            <p style="margin: 0;"><strong>📍 Location:</strong> ${locationText}</p>
            ${booking.meetingLink ? `<p style="margin: 12px 0 0 0;"><strong>🔗 Meeting Link:</strong> <a href="${booking.meetingLink}">${booking.meetingLink}</a></p>` : ''}
          </div>
          
          ${booking.program.isPaid ? `
          <div style="background: #fff3cd; border-radius: 12px; padding: 24px; margin: 24px 0;">
            <p style="margin: 0; color: #856404;"><strong>💳 Payment Required</strong></p>
            <p style="margin: 8px 0 0 0; color: #856404;">Amount: $${booking.program.price} CAD</p>
            <p style="margin: 8px 0 0 0;"><a href="https://book.sukantratnakar.com/checkout/${booking.id}" style="color: #0d6efd;">Complete Payment →</a></p>
          </div>
          ` : ''}
          
          <p style="color: #666; font-size: 16px;">You'll receive a reminder 30 minutes before the meeting.</p>
          
          <div style="margin: 32px 0;">
            <a href="https://book.sukantratnakar.com/booking/${booking.id}" style="display: inline-block; background: #0d6efd; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 500;">View Booking Details</a>
          </div>
          
          <p style="color: #999; font-size: 14px; margin-top: 32px;">
            Need to make changes? Reply to this email or visit our booking page.
          </p>
          
          <hr style="border: none; border-top: 1px solid #eee; margin: 32px 0;">
          
          <p style="color: #999; font-size: 12px;">
            Sukant Ratnakar<br>
            https://book.sukantratnakar.com
          </p>
        </div>
      `
    })

    console.log(`Confirmation email sent to ${booking.clientEmail}`)
  } catch (error) {
    console.error('Error sending confirmation email:', error)
  }
}

export async function sendReminderEmail(booking: {
  id: string
  clientName: string
  clientEmail: string
  scheduledAt: Date
  duration: number
  location: string
  meetingLink?: string | null
  program: { name: string }
}) {
  if (!resend) {
    console.error('Email not configured')
    return
  }

  const settings = await prisma.settings.findUnique({ where: { id: 'main' } })
  const fromEmail = settings?.emailFromAddress || 'bookings@sukantratnakar.com'

  const dateLabel = formatInTimeZone(booking.scheduledAt, OWNER_TIMEZONE, 'EEEE, MMMM d, yyyy')
  const timeLabel = formatInTimeZone(booking.scheduledAt, OWNER_TIMEZONE, 'h:mm a')

  try {
    await resend.emails.send({
      from: `Sukant Ratnakar <${fromEmail}>`,
      to: booking.clientEmail,
      subject: `⏰ Reminder: Meeting in 30 minutes`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #1a1a1a; margin-bottom: 24px;">Meeting in 30 Minutes ⏰</h1>
          
          <p style="color: #666; font-size: 16px;">Hi ${booking.clientName},</p>
          
          <p style="color: #666; font-size: 16px;">This is a reminder that your meeting is starting soon.</p>
          
          <div style="background: #f5f5f5; border-radius: 12px; padding: 24px; margin: 24px 0;">
            <p style="margin: 0 0 12px 0;"><strong>📌 Service:</strong> ${booking.program.name}</p>
            <p style="margin: 0 0 12px 0;"><strong>📅 Date:</strong> ${dateLabel}</p>
            <p style="margin: 0 0 12px 0;"><strong>⏰ Time:</strong> ${timeLabel} (Saskatoon time)</p>
            <p style="margin: 0;"><strong>⏱️ Duration:</strong> ${booking.duration} minutes</p>
            ${booking.meetingLink ? `<p style="margin: 12px 0 0 0;"><strong>🔗 Join Meeting:</strong> <a href="${booking.meetingLink}" style="color: #0d6efd;">${booking.meetingLink}</a></p>` : ''}
          </div>
          
          ${booking.meetingLink ? `
          <div style="margin: 32px 0;">
            <a href="${booking.meetingLink}" style="display: inline-block; background: #0d6efd; color: white; padding: 16px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 18px;">Join Meeting Now →</a>
          </div>
          ` : ''}
          
          <p style="color: #666; font-size: 16px;">See you soon! 🙌</p>
          
          <hr style="border: none; border-top: 1px solid #eee; margin: 32px 0;">
          
          <p style="color: #999; font-size: 12px;">
            Sukant Ratnakar<br>
            https://book.sukantratnakar.com
          </p>
        </div>
      `
    })

    // Record that reminder was sent
    await prisma.reminder.create({
      data: {
        bookingId: booking.id,
        channel: 'email',
        success: true
      }
    })

    console.log(`Reminder email sent to ${booking.clientEmail}`)
  } catch (error) {
    console.error('Error sending reminder email:', error)
    
    await prisma.reminder.create({
      data: {
        bookingId: booking.id,
        channel: 'email',
        success: false,
        error: String(error)
      }
    })
  }
}

// Send email to owner about new booking
export async function sendOwnerNotification(booking: {
  id: string
  clientName: string
  clientEmail: string
  clientPhone?: string | null
  scheduledAt: Date
  duration: number
  location: string
  agenda?: string | null
  program: { name: string; isPaid: boolean; price: number }
}) {
  if (!resend) return

  const settings = await prisma.settings.findUnique({ where: { id: 'main' } })
  if (!settings?.businessEmail) return

  const fromEmail = settings?.emailFromAddress || 'bookings@sukantratnakar.com'
  const dateLabel = formatInTimeZone(booking.scheduledAt, OWNER_TIMEZONE, 'EEEE, MMMM d, yyyy')
  const timeLabel = formatInTimeZone(booking.scheduledAt, OWNER_TIMEZONE, 'h:mm a')

  try {
    await resend.emails.send({
      from: `Booking System <${fromEmail}>`,
      to: settings.businessEmail,
      subject: `📅 New Booking: ${booking.clientName} - ${booking.program.name}`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #1a1a1a; margin-bottom: 24px;">New Booking 📅</h1>
          
          <div style="background: #f5f5f5; border-radius: 12px; padding: 24px; margin: 24px 0;">
            <p style="margin: 0 0 12px 0;"><strong>👤 Client:</strong> ${booking.clientName}</p>
            <p style="margin: 0 0 12px 0;"><strong>📧 Email:</strong> ${booking.clientEmail}</p>
            ${booking.clientPhone ? `<p style="margin: 0 0 12px 0;"><strong>📞 Phone:</strong> ${booking.clientPhone}</p>` : ''}
            <p style="margin: 0 0 12px 0;"><strong>📌 Service:</strong> ${booking.program.name}</p>
            <p style="margin: 0 0 12px 0;"><strong>📅 Date:</strong> ${dateLabel}</p>
            <p style="margin: 0 0 12px 0;"><strong>⏰ Time:</strong> ${timeLabel}</p>
            <p style="margin: 0 0 12px 0;"><strong>⏱️ Duration:</strong> ${booking.duration} minutes</p>
            ${booking.program.isPaid ? `<p style="margin: 0 0 12px 0;"><strong>💰 Amount:</strong> $${booking.program.price} CAD (payment pending)</p>` : ''}
            ${booking.agenda ? `<p style="margin: 0;"><strong>📝 Agenda:</strong> ${booking.agenda}</p>` : ''}
          </div>
          
          <div style="margin: 32px 0;">
            <a href="https://book.sukantratnakar.com/admin/bookings" style="display: inline-block; background: #0d6efd; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 500;">View in Admin →</a>
          </div>
        </div>
      `
    })

    console.log('Owner notification email sent')
  } catch (error) {
    console.error('Error sending owner notification:', error)
  }
}
