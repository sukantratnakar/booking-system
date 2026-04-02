import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import prisma from '@/lib/db'

// Initialize Stripe
const getStripe = () => {
  const secretKey = process.env.STRIPE_SECRET_KEY
  if (!secretKey) {
    throw new Error('STRIPE_SECRET_KEY not configured')
  }
  return new Stripe(secretKey)
}

// POST - Create checkout session for a booking
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { bookingId } = body

    if (!bookingId) {
      return NextResponse.json({ error: 'Booking ID required' }, { status: 400 })
    }

    // Get booking details
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { program: true }
    })

    if (!booking) {
      return NextResponse.json({ error: 'Booking not found' }, { status: 404 })
    }

    if (!booking.program.isPaid) {
      return NextResponse.json({ error: 'This is not a paid session' }, { status: 400 })
    }

    if (booking.paymentStatus === 'completed') {
      return NextResponse.json({ error: 'Payment already completed' }, { status: 400 })
    }

    const stripe = getStripe()
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://book.sukantratnakar.com'

    // Create Stripe checkout session
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: booking.currency.toLowerCase(),
            product_data: {
              name: booking.program.name,
              description: `${booking.program.duration} minute session with Sukant Ratnakar`,
            },
            unit_amount: Math.round(booking.amount * 100), // Convert to cents
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      success_url: `${appUrl}/booking/${bookingId}/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/booking/${bookingId}/cancel`,
      customer_email: booking.clientEmail,
      metadata: {
        bookingId: booking.id,
        programId: booking.programId,
        clientName: booking.clientName,
      },
    })

    // Update booking with Stripe session ID
    await prisma.booking.update({
      where: { id: bookingId },
      data: {
        stripePaymentId: session.id,
        paymentStatus: 'pending'
      }
    })

    return NextResponse.json({ 
      sessionId: session.id,
      url: session.url 
    })
  } catch (error) {
    console.error('Error creating checkout session:', error)
    return NextResponse.json({ error: 'Failed to create checkout session' }, { status: 500 })
  }
}
