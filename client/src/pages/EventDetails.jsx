import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, CalendarDays, Check, ChevronRight, Clock3, Copy,
  ExternalLink, Heart, MapPin, Navigation, Share2, ShieldCheck, Sparkles,
  Star, Ticket, UsersRound,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatDate, formatLongDate, formatPrice, formatTime, getDateParts, isPastEvent, seatsLeft } from '../utils/format';
import RegistrationModal, { TicketSuccessModal } from '../components/RegistrationModal';
import EventCard from '../components/EventCard';

export default function EventDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { events, registrations, user, openAuth, notify } = useApp();
  const event = events.find((item) => item.id === id);
  const [registrationOpen, setRegistrationOpen] = useState(false);
  const [successRegistration, setSuccessRegistration] = useState(null);
  const [saved, setSaved] = useState(false);
  const [following, setFollowing] = useState(false);
  const [tab, setTab] = useState('overview');

  const existingRegistration = registrations.find((registration) => registration.eventId === id && registration.userId === user?.id && registration.status === 'confirmed');
  const relatedEvents = useMemo(() => {
    if (!event) return [];
    const sameCategory = events.filter((item) => item.id !== event.id && item.category === event.category && !isPastEvent(item));
    const others = events.filter((item) => item.id !== event.id && item.category !== event.category && !isPastEvent(item));
    return [...sameCategory, ...others].slice(0, 3);
  }, [events, event]);

  if (!event) return <div className="empty-state page-container not-found"><div className="empty-state-icon"><Ticket size={30} /></div><h1>Event not found</h1><p>This event may have been removed or the link is incorrect.</p><Link to="/" className="button button-primary"><ArrowLeft size={17} />Back to discover</Link></div>;

  const past = isPastEvent(event);
  const remaining = seatsLeft(event);
  const percentage = Math.min(100, Math.round((event.registeredCount / event.capacity) * 100));
  const date = getDateParts(event.date);
  const descriptionParagraphs = (event.longDescription || event.description).split('\n').filter(Boolean);

  function startRegistration() {
    if (!user) return openAuth('login');
    if (existingRegistration) return navigate('/tickets');
    if (remaining === 0) return notify('This event is sold out. Check back if another seat becomes available.', 'info');
    setRegistrationOpen(true);
  }

  async function shareEvent() {
    const shareData = { title: event.title, text: event.description, url: window.location.href };
    try {
      if (navigator.share) await navigator.share(shareData);
      else { await navigator.clipboard.writeText(window.location.href); notify('Event link copied to your clipboard.'); }
    } catch (error) {
      if (error.name !== 'AbortError') notify('You can copy the event link from your browser’s address bar.', 'info');
    }
  }

  return (
    <div className="event-details-page page-container">
      <nav className="breadcrumbs" aria-label="Breadcrumb"><Link to="/">Discover</Link><ChevronRight size={14} /><Link to={`/?category=${encodeURIComponent(event.category)}`}>{event.category}</Link><ChevronRight size={14} /><span>{event.title}</span></nav>
      <div className="event-detail-grid">
        <div className="event-detail-main">
          <div className="event-detail-image-wrap"><img src={event.image} alt={event.title} /><span className="event-detail-category">{event.category}</span><div className="event-image-actions"><button className={saved ? 'saved' : ''} onClick={() => { setSaved(!saved); notify(saved ? 'Removed from saved events.' : 'Event saved.', 'info'); }} aria-label="Save event"><Heart size={19} fill={saved ? 'currentColor' : 'none'} /></button><button onClick={shareEvent} aria-label="Share event"><Share2 size={19} /></button></div>{past && <span className="detail-past-badge">This event has ended</span>}</div>
          <div className="event-detail-title-row"><div><div className="detail-rating"><Star size={16} fill="currentColor" /><strong>{event.rating || 'New'}</strong>{event.reviews > 0 && <span>({event.reviews} reviews)</span>}<i /> <span>{event.registeredCount} attending</span></div><h1>{event.title}</h1><p>{event.description}</p></div></div>
          <div className="event-quick-meta"><div><span className="quick-meta-icon"><CalendarDays size={21} /></span><div><small>DATE</small><strong>{formatDate(event.date, { weekday: 'short' })}</strong>{event.endDate !== event.date && <span>to {formatDate(event.endDate)}</span>}</div></div><div><span className="quick-meta-icon"><Clock3 size={21} /></span><div><small>TIME</small><strong>{formatTime(event.time)} – {formatTime(event.endTime)}</strong><span>{event.timezone || 'Local time'}</span></div></div><div><span className="quick-meta-icon"><MapPin size={21} /></span><div><small>LOCATION</small><strong>{event.venue}</strong><span>{event.city}</span></div></div></div>
          <div className="organizer-row"><span className="organizer-avatar">{event.organizer?.initials || 'GO'}</span><div><small>ORGANIZED BY</small><strong>{event.organizer?.name || 'Gatherly Organizer'}</strong><span>{event.organizer?.handle || '@gatherly'}</span></div><button className={`button button-small ${following ? 'button-secondary' : 'button-outline'}`} onClick={() => { setFollowing(!following); notify(following ? 'Unfollowed organizer.' : `You’re now following ${event.organizer?.name}.`, 'info'); }}>{following ? <><Check size={15} />Following</> : 'Follow'}</button></div>
          <div className="detail-tabs"><button className={tab === 'overview' ? 'active' : ''} onClick={() => setTab('overview')}>Overview</button><button className={tab === 'agenda' ? 'active' : ''} onClick={() => setTab('agenda')}>Agenda</button><button className={tab === 'location' ? 'active' : ''} onClick={() => setTab('location')}>Location</button></div>
          <div className="detail-tab-content">
            {tab === 'overview' && <><section><h2>About this event</h2>{descriptionParagraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}</section><section><h2>What to expect</h2><div className="expect-grid">{['Welcome drink included', 'All skill levels welcome', 'Networking opportunities', 'Digital ticket & QR entry', 'Accessible venue', 'Free cancellation'].map((item) => <div key={item}><span><Check size={15} /></span>{item}</div>)}</div></section>{event.tags?.length > 0 && <div className="detail-tags">{event.tags.map((tag) => <span key={tag}>#{tag}</span>)}</div>}</>}
            {tab === 'agenda' && <section><h2>Event agenda</h2><p className="tab-intro">Plan your day. All times are shown in {event.timezone || 'the venue’s local timezone'}.</p>{event.agenda?.length ? <div className="agenda-list">{event.agenda.map((item, index) => <div className="agenda-item" key={`${item.time}-${item.title}`}><div className="agenda-time">{formatTime(item.time)}</div><div className="agenda-line"><span>{index + 1}</span><i /></div><div className="agenda-item-content"><h3>{item.title}</h3><p>{index === 0 ? 'Check in with your digital ticket and meet fellow attendees.' : 'Session details and speaker information will be shared soon.'}</p></div></div>)}</div> : <div className="empty-state compact"><CalendarDays size={28} /><h3>Agenda coming soon</h3><p>The organizer is still putting the finishing touches on the schedule.</p></div>}</section>}
            {tab === 'location' && <section><h2>Getting there</h2><p className="tab-intro">{event.address}</p><div className="map-card"><div className="map-roads"><i /><i /><i /><i /><i /></div><span className="map-label label-one">CITY CENTER</span><span className="map-label label-two">RIVERSIDE</span><div className="map-marker"><MapPin size={28} fill="currentColor" /><span>{event.venue}</span></div><button className="map-directions"><Navigation size={16} />You are here</button></div><a className="button button-secondary" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${event.venue}, ${event.address}`)}`} target="_blank" rel="noreferrer">Open in Google Maps<ExternalLink size={16} /></a><div className="venue-notes"><h3>Venue information</h3><p><Check size={15} />Step-free access and accessible restrooms</p><p><Check size={15} />Public transport stops within a 5-minute walk</p><p><Clock3 size={15} />Doors open 30 minutes before the start time</p></div></section>}
          </div>
        </div>

        <aside className="booking-sidebar">
          <div className="booking-card">
            <div className="booking-price"><span>{past ? 'Event price' : 'Ticket price'}</span><div><strong>{formatPrice(event.price)}</strong>{Number(event.price) > 0 && <small>/ person</small>}</div></div>
            <div className="booking-date"><div><span>{date.month}</span><strong>{date.day}</strong></div><section><strong>{formatLongDate(event.date)}</strong><span>{formatTime(event.time)} – {formatTime(event.endTime)}</span></section></div>
            {!past && <div className="booking-availability"><div><span>{remaining === 0 ? 'Sold out' : `${remaining} seats left`}</span><span>{percentage}% booked</span></div><div className="seat-progress"><i style={{ width: `${percentage}%` }} /></div><small><UsersRound size={14} />{event.registeredCount} of {event.capacity} seats booked</small></div>}
            {existingRegistration ? <Link to="/tickets" className="button button-primary booking-button"><Ticket size={18} />View your ticket<ArrowRight size={17} /></Link> : <button className="button button-primary booking-button" onClick={startRegistration} disabled={past || remaining === 0}>{past ? 'Event ended' : remaining === 0 ? 'Sold out' : <>Register now<ArrowRight size={18} /></>}</button>}
            {!past && !existingRegistration && remaining > 0 && <p className="booking-urgency"><Clock3 size={14} />Popular event — book soon to secure your spot</p>}
            <div className="booking-perks"><span><ShieldCheck size={16} />Secure registration</span><span><Ticket size={16} />Instant QR ticket</span><span><CalendarDays size={16} />Free cancellation</span></div>
            <button className="booking-share" onClick={shareEvent}><Copy size={15} />Share with friends</button>
          </div>
          <div className="booking-help"><span><Sparkles size={19} /></span><div><strong>Need a hand?</strong><p>Our support team is here for you.</p><a href="mailto:hello@gatherly.app">Contact support<ArrowRight size={14} /></a></div></div>
        </aside>
      </div>

      {relatedEvents.length > 0 && <section className="related-events"><div className="section-heading"><div><span className="section-kicker">KEEP EXPLORING</span><h2>You may also like</h2></div><Link to="/">View all events<ArrowRight size={16} /></Link></div><div className="related-events-grid">{relatedEvents.map((item) => <EventCard key={item.id} event={item} />)}</div></section>}
      <RegistrationModal event={event} open={registrationOpen} onClose={() => setRegistrationOpen(false)} onSuccess={setSuccessRegistration} />
      <TicketSuccessModal registration={successRegistration} event={event} open={Boolean(successRegistration)} onClose={() => setSuccessRegistration(null)} />
    </div>
  );
}
