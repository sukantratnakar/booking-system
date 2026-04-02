import { Resend } from 'resend';

const resend = new Resend('re_CPgsGuNY_9FA5g484GTauPTx14BYE8qtw');

// Create ICS content for Sunday Feb 8, 2026 at 2:00 PM Saskatoon time (UTC-6)
// 2 PM CST = 8 PM UTC
const icsContent = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//Sukant Ratnakar//Calendar//EN
METHOD:REQUEST
BEGIN:VEVENT
UID:dr-sudhir-feb8-2026@sukantratnakar.com
DTSTAMP:20260206T225100Z
DTSTART:20260208T200000Z
DTEND:20260208T210000Z
SUMMARY:Appointment with Dr Sudhir
LOCATION:35 Mandalay Drive, Baker Road, Casa Rio East, Corman Park, S7T 1E3 Canada
DESCRIPTION:Meeting with Dr Sudhir at his house
STATUS:CONFIRMED
END:VEVENT
END:VCALENDAR`;

async function sendInvites() {
  const recipients = [
    'nidhi.k.ratnakar@gmail.com',
    'Quantraz.canada@gmail.com'
  ];

  for (const email of recipients) {
    try {
      const result = await resend.emails.send({
        from: 'Booking <onboarding@resend.dev>',
        to: email,
        subject: 'Calendar Invite: Appointment with Dr Sudhir - Sunday Feb 8 at 2:00 PM',
        html: `
          <h2>📅 Appointment with Dr Sudhir</h2>
          <p><strong>Date:</strong> Sunday, February 8, 2026</p>
          <p><strong>Time:</strong> 2:00 PM (Saskatoon time)</p>
          <p><strong>Location:</strong> 35 Mandalay Drive, Baker Road, Casa Rio East, Corman Park, S7T 1E3 Canada</p>
          <br>
          <p>The calendar invite is attached. Please add it to your calendar.</p>
        `,
        attachments: [
          {
            filename: 'appointment.ics',
            content: Buffer.from(icsContent).toString('base64'),
          }
        ]
      });
      console.log('✓ Invite sent to', email, result);
    } catch (error) {
      console.error('✗ Failed to send to', email, error);
    }
  }
}

sendInvites();
