const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const QRCode = require('qrcode');
const connectDB = require('../config/db');
const User = require('../models/User');
const Event = require('../models/Event');
const Registration = require('../models/Registration');

const futureDate = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

async function createTicket(event, attendee, ticketNumber) {
  const qrValue = JSON.stringify({ v: 1, ticket: ticketNumber, event: event._id.toString() });
  const qrCode = await QRCode.toDataURL(qrValue, { width: 320, margin: 2 });
  await Registration.create({
    user: attendee._id,
    event: event._id,
    attendeeName: attendee.name,
    attendeeEmail: attendee.email,
    quantity: 1,
    ticketNumber,
    qrValue,
    qrCode,
    activeKey: `${attendee._id}:${event._id}`,
    status: 'confirmed',
    emailSent: false,
  });
  await Event.updateOne({ _id: event._id }, { $inc: { registeredCount: 1 } });
}

async function seed() {
  const force = process.argv.includes('--force');
  await connectDB();
  try {
    if (!force && await Event.estimatedDocumentCount() > 0) {
      console.log('Database already contains events. No changes made. Use `npm run seed -- --force` only if you intend to replace demo data.');
      return;
    }

    const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@gatherly.app').toLowerCase();
    const attendeeEmail = (process.env.SEED_ATTENDEE_EMAIL || 'attendee@gatherly.app').toLowerCase();
    const password = await bcrypt.hash(process.env.SEED_PASSWORD || 'ChangeThisSeedPassword123!', 12);

    // Seed is intended for an empty database. --force explicitly replaces event data.
    await Registration.deleteMany({});
    await Event.deleteMany({});
    await User.deleteMany({ email: { $in: [adminEmail, attendeeEmail] } });

    const [admin, attendee] = await User.create([
      {
        name: 'Alex Morgan', email: adminEmail, password, role: 'admin',
        location: 'New York', bio: 'Community builder and Gatherly administrator.',
      },
      {
        name: 'Jordan Lee', email: attendeeEmail, password, role: 'attendee',
        location: 'Brooklyn', bio: 'Designer, developer and lifelong learner.',
      },
    ]);

    const events = await Event.create([
      {
        organizer: admin._id,
        title: 'Future of AI Summit',
        description: 'A practical gathering for people building a more thoughtful future with artificial intelligence.',
        longDescription: 'Join researchers, founders and industry leaders for keynotes, hands-on labs and meaningful conversations about responsible AI.',
        category: 'Technology', date: futureDate(10), endDate: futureDate(10), time: '09:00', endTime: '18:00',
        venue: 'The Glasshouse', city: 'New York', address: '660 12th Avenue, New York, NY',
        capacity: 500, price: 49, image: '/images/ai-summit.jpg', featured: true,
        tags: ['AI', 'Innovation'], agenda: [{ time: '09:00', title: 'Welcome coffee' }, { time: '10:00', title: 'Opening keynote' }],
      },
      {
        organizer: admin._id,
        title: 'Design Systems Masterclass',
        description: 'Learn to build accessible, scalable design systems in a small-group practical workshop.',
        longDescription: 'Cover tokens, governance, accessibility, documentation and adoption with guidance from experienced design systems practitioners.',
        category: 'Design', date: futureDate(18), endDate: futureDate(18), time: '10:00', endTime: '16:30',
        venue: 'Second Home', city: 'London', address: '68 Hanbury Street, London',
        capacity: 80, price: 25, image: '/images/design-workshop.jpg', tags: ['UX', 'Accessibility'],
      },
      {
        organizer: admin._id,
        title: 'Startup Founders Meetup',
        description: 'Meet ambitious founders and operators for honest conversations, useful intros and coffee.',
        longDescription: 'A curated community meetup with a short fireside chat followed by open networking. Free to attend with registration.',
        category: 'Business', date: futureDate(25), endDate: futureDate(25), time: '18:30', endTime: '21:00',
        venue: 'The Yard', city: 'Brooklyn', address: '85 Jay Street, Brooklyn, NY',
        capacity: 120, price: 0, image: '/images/networking.jpg', tags: ['Startups', 'Networking'],
      },
    ]);

    await createTicket(events[0], attendee, 'GTH-SEED01');
    await createTicket(events[1], attendee, 'GTH-SEED02');
    console.log(`Seeded ${events.length} events and 2 QR tickets.`);
    console.log(`Admin: ${adminEmail}`);
    console.log(`Attendee: ${attendeeEmail}`);
    console.log('Both seed accounts use the password configured in SEED_PASSWORD. Change it before deployment.');
  } finally {
    await mongoose.disconnect();
  }
}

seed().catch((error) => {
  console.error(`Seed failed: ${error.message}`);
  process.exit(1);
});
