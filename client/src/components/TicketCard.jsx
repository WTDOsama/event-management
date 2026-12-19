import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowUpRight, CalendarPlus, MapPin, MoreHorizontal, Ticket, XCircle } from 'lucide-react';
import { downloadCalendarEvent, formatDate, formatTime, isPastEvent } from '../utils/format';
import { useApp } from '../context/AppContext';

export default function TicketCard({ registration, event, onCancel, featured = false }) {
  const { notify } = useApp();
  if (!event) return null;
  const past = isPastEvent(event);
  const cancelled = registration.status === 'cancelled';
  const checkedIn = registration.status === 'checked-in';

  function addToCalendar() {
    downloadCalendarEvent(event);
    notify('Calendar invite downloaded.', 'info');
  }

  return (
    <article className={`ticket-card ${featured ? 'ticket-card-featured' : ''} ${cancelled ? 'ticket-cancelled' : ''}`}>
      <div className="ticket-main">
        <div className="ticket-image-wrap"><img src={event.image} alt="" /><span>{event.category}</span></div>
        <div className="ticket-info">
          <div className="ticket-status-row"><span className={`status-badge status-${checkedIn ? 'checked' : cancelled ? 'cancelled' : past ? 'past' : 'confirmed'}`}>{checkedIn ? 'Checked in' : cancelled ? 'Cancelled' : past ? 'Attended' : 'Confirmed'}</span><span className="ticket-order">Order #{registration.ticketNumber}</span></div>
          <Link to={`/events/${event.id}`}><h3>{event.title}</h3></Link>
          <div className="ticket-event-details"><span><CalendarPlus size={16} />{formatDate(event.date, { weekday: 'short' })} · {formatTime(event.time)}</span><span><MapPin size={16} />{event.venue} · {event.city}</span></div>
          <div className="ticket-attendee"><span>Attendee</span><strong>{registration.attendeeName}</strong><span>·</span><span>{registration.quantity} {registration.quantity === 1 ? 'ticket' : 'tickets'}</span></div>
          {!cancelled && <div className="ticket-actions"><button className="button button-secondary button-small" onClick={addToCalendar}><CalendarPlus size={16} />Add to calendar</button><Link className="button button-text button-small" to={`/events/${event.id}`}>Event details<ArrowUpRight size={16} /></Link>{!past && onCancel && <button className="ticket-cancel-button" onClick={() => onCancel(registration)}><XCircle size={16} />Cancel</button>}</div>}
        </div>
      </div>
      <div className="ticket-stub">
        <div className="ticket-stub-heading"><Ticket size={16} /><span>ENTRY PASS</span></div>
        <div className={`ticket-qr ${cancelled ? 'qr-disabled' : ''}`}><QRCodeSVG value={registration.qrValue || registration.ticketNumber} size={featured ? 132 : 112} level="M" /></div>
        <strong>{registration.ticketNumber}</strong>
        <span>{cancelled ? 'Not valid for entry' : 'Scan at the entrance'}</span>
      </div>
    </article>
  );
}
