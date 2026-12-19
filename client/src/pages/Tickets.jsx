import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarCheck2, CalendarDays, CheckCircle2, Compass, Ticket, XCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import TicketCard from '../components/TicketCard';
import { ConfirmDialog } from '../components/Modal';
import { isPastEvent } from '../utils/format';

export default function Tickets() {
  const { user, events, registrations, cancelRegistration, openAuth } = useApp();
  const [tab, setTab] = useState('upcoming');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const myRegistrations = useMemo(() => registrations.filter((registration) => registration.userId === user?.id).map((registration) => ({ registration, event: events.find((event) => event.id === registration.eventId) || registration.event })).filter((item) => item.event), [registrations, events, user]);
  const upcoming = myRegistrations.filter(({ registration, event }) => registration.status === 'confirmed' && !isPastEvent(event)).sort((a, b) => new Date(a.event.date) - new Date(b.event.date));
  const past = myRegistrations.filter(({ registration, event }) => registration.status !== 'cancelled' && (isPastEvent(event) || registration.status === 'checked-in')).sort((a, b) => new Date(b.event.date) - new Date(a.event.date));
  const cancelled = myRegistrations.filter(({ registration }) => registration.status === 'cancelled');
  const visible = tab === 'upcoming' ? upcoming : tab === 'past' ? past : cancelled;

  async function confirmCancel() {
    setBusy(true);
    try { await cancelRegistration(cancelTarget.registration.id); setCancelTarget(null); } finally { setBusy(false); }
  }

  if (!user) return <div className="empty-state page-container auth-required"><div className="empty-state-icon"><Ticket size={31} /></div><h1>Your tickets, all in one place</h1><p>Log in to view your upcoming events, digital tickets and QR entry passes.</p><button className="button button-primary" onClick={() => openAuth('login')}>Log in to view tickets<ArrowRight size={17} /></button></div>;

  return (
    <div className="tickets-page page-container">
      <section className="page-title-row"><div><p className="page-eyebrow">YOUR COLLECTION</p><h1>My tickets</h1><p>Everything you’re going to, ready when you are.</p></div><Link to="/" className="button button-primary"><Compass size={17} />Discover events</Link></section>
      <section className="ticket-stats"><div><span className="stat-icon purple"><CalendarCheck2 size={22} /></span><section><strong>{upcoming.length}</strong><span>Upcoming events</span></section></div><div><span className="stat-icon green"><CheckCircle2 size={22} /></span><section><strong>{past.length}</strong><span>Events attended</span></section></div><div><span className="stat-icon orange"><Ticket size={22} /></span><section><strong>{myRegistrations.filter(({ registration }) => registration.status !== 'cancelled').reduce((sum, { registration }) => sum + Number(registration.quantity || 1), 0)}</strong><span>Valid tickets</span></section></div></section>
      <div className="ticket-tabs"><button className={tab === 'upcoming' ? 'active' : ''} onClick={() => setTab('upcoming')}>Upcoming<span>{upcoming.length}</span></button><button className={tab === 'past' ? 'active' : ''} onClick={() => setTab('past')}>Past<span>{past.length}</span></button><button className={tab === 'cancelled' ? 'active' : ''} onClick={() => setTab('cancelled')}>Cancelled<span>{cancelled.length}</span></button></div>
      {visible.length > 0 ? <div className="tickets-list">{visible.map(({ registration, event }, index) => <TicketCard key={registration.id} registration={registration} event={event} featured={tab === 'upcoming' && index === 0} onCancel={(target) => setCancelTarget({ registration: target, event })} />)}</div> : <div className="empty-state ticket-empty"><div className="empty-state-icon">{tab === 'cancelled' ? <XCircle size={30} /> : <CalendarDays size={30} />}</div><h3>{tab === 'upcoming' ? 'Your next adventure starts here' : tab === 'past' ? 'No past events yet' : 'No cancelled tickets'}</h3><p>{tab === 'upcoming' ? 'Explore upcoming experiences and reserve your spot. Your digital tickets will appear here.' : tab === 'past' ? 'Once you attend an event, it will show up in this collection.' : 'Any cancelled registrations will be kept here for your records.'}</p>{tab === 'upcoming' && <Link to="/" className="button button-primary">Find your next event<ArrowRight size={17} /></Link>}</div>}
      {upcoming.length > 0 && tab === 'upcoming' && <div className="ticket-help-note"><CalendarDays size={19} /><div><strong>Plan ahead with ease</strong><p>Add events to your calendar, keep your QR code handy and arrive 15–30 minutes early.</p></div></div>}
      <ConfirmDialog open={Boolean(cancelTarget)} onClose={() => setCancelTarget(null)} onConfirm={confirmCancel} busy={busy} danger title="Cancel this registration?" message={cancelTarget ? `Your ${cancelTarget.event.title} ticket will be cancelled and ${cancelTarget.registration.quantity} seat(s) will be released. This cannot be undone.` : ''} confirmLabel="Yes, cancel ticket" />
    </div>
  );
}
