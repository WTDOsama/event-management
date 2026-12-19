import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CalendarDays, Heart, MapPin, Users, BriefcaseBusiness, Cpu, HeartPulse, LayoutGrid, Music2, Palette, UtensilsCrossed } from 'lucide-react';
import { formatPrice, formatTime, getDateParts, isPastEvent, seatsLeft } from '../utils/format';
import { useApp } from '../context/AppContext';

const categoryIcons = {
  all: LayoutGrid,
  Technology: Cpu,
  Music: Music2,
  Business: BriefcaseBusiness,
  Design: Palette,
  'Food & Drink': UtensilsCrossed,
  Wellness: HeartPulse,
};

export function CategoryIcon({ category, size = 18 }) {
  const Icon = categoryIcons[category] || CalendarDays;
  return <Icon size={size} strokeWidth={1.8} />;
}

export default function EventCard({ event, horizontal = false }) {
  const [saved, setSaved] = useState(() => {
    try { return JSON.parse(localStorage.getItem('gatherly_saved') || '[]').includes(event.id); } catch { return false; }
  });
  const { notify } = useApp();
  const date = getDateParts(event.date);
  const past = isPastEvent(event);
  const remaining = seatsLeft(event);
  const lowSeats = remaining > 0 && remaining <= 20;

  function toggleSaved(eventObject) {
    eventObject.preventDefault();
    eventObject.stopPropagation();
    const next = !saved;
    setSaved(next);
    try {
      const current = JSON.parse(localStorage.getItem('gatherly_saved') || '[]');
      const updated = next ? [...new Set([...current, event.id])] : current.filter((id) => id !== event.id);
      localStorage.setItem('gatherly_saved', JSON.stringify(updated));
    } catch { /* Storage can be unavailable in strict privacy modes. */ }
    notify(next ? 'Event saved on this device.' : 'Removed from your saved events.', 'info');
  }

  return (
    <article className={`event-card ${horizontal ? 'event-card-horizontal' : ''} ${past ? 'event-past' : ''}`}>
      <Link to={`/events/${event.id}`} className="event-card-image-wrap" aria-label={`View ${event.title}`}>
        <img src={event.image} alt="" className="event-card-image" />
        <div className="event-date-badge"><span>{date.month}</span><strong>{date.day}</strong></div>
        <span className={`event-category-badge category-${event.category.toLowerCase().replaceAll(' ', '-').replace('&', 'and')}`}>{event.category}</span>
        {past && <span className="past-badge">Past event</span>}
      </Link>
      <button className={`save-button ${saved ? 'saved' : ''}`} onClick={toggleSaved} aria-label={saved ? 'Unsave event' : 'Save event'}>
        <Heart size={18} fill={saved ? 'currentColor' : 'none'} />
      </button>
      <div className="event-card-body">
        <div className="event-card-meta">
          <span><CalendarDays size={14} />{date.weekday}, {formatTime(event.time)}</span>
          <span className="event-rating">★ {event.rating || 'New'}</span>
        </div>
        <Link to={`/events/${event.id}`} className="event-card-title-link"><h3>{event.title}</h3></Link>
        <p className="event-card-description">{event.description}</p>
        <div className="event-card-location"><MapPin size={15} /><span>{event.venue} · {event.city}</span></div>
        <div className="event-card-footer">
          <div className="event-price"><strong>{formatPrice(event.price)}</strong>{Number(event.price) > 0 && <span> / person</span>}</div>
          <div className={`seat-label ${lowSeats ? 'low-seats' : ''}`}>
            <Users size={14} />
            <span>{past ? `${event.registeredCount} attended` : remaining === 0 ? 'Sold out' : lowSeats ? `Only ${remaining} left` : `${remaining} seats left`}</span>
          </div>
        </div>
        <Link to={`/events/${event.id}`} className="event-card-link" aria-label={`View details for ${event.title}`}><ArrowUpRight size={18} /></Link>
      </div>
    </article>
  );
}
