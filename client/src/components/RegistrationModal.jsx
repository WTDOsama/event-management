import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowRight, CalendarDays, Check, CheckCircle2, Mail, Minus, Plus, ShieldCheck, Ticket, UserRound } from 'lucide-react';
import Modal from './Modal';
import { useApp } from '../context/AppContext';
import { formatDate, formatPrice, formatTime, seatsLeft } from '../utils/format';

export default function RegistrationModal({ event, open, onClose, onSuccess }) {
  const { user, registerForEvent } = useApp();
  const [form, setForm] = useState({ attendeeName: '', attendeeEmail: '', quantity: 1 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const available = event ? seatsLeft(event) : 0;

  useEffect(() => {
    if (open && event) {
      setForm({ attendeeName: user?.name || '', attendeeEmail: user?.email || '', quantity: 1 });
      setError('');
    }
  }, [open, event, user]);

  if (!event) return null;

  async function submit(submitEvent) {
    submitEvent.preventDefault();
    setError('');
    if (form.attendeeName.trim().length < 2) return setError('Please enter the attendee’s full name.');
    if (!/^\S+@\S+\.\S+$/.test(form.attendeeEmail)) return setError('Please enter a valid email address.');
    setBusy(true);
    try {
      const registration = await registerForEvent(event.id, form);
      onSuccess(registration);
      onClose();
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Complete your registration" subtitle="You’re one step away from a great experience." size="registration" className="registration-modal">
      <div className="registration-layout">
        <form className="registration-form" onSubmit={submit}>
          <div className="registration-section-title"><span>1</span><div><h3>Attendee details</h3><p>Your ticket and confirmation will use these details.</p></div></div>
          <label className="form-field"><span>Full name</span><div className="input-with-icon"><UserRound size={18} /><input value={form.attendeeName} onChange={(e) => setForm({ ...form, attendeeName: e.target.value })} placeholder="Attendee’s full name" /></div></label>
          <label className="form-field"><span>Email address</span><div className="input-with-icon"><Mail size={18} /><input type="email" value={form.attendeeEmail} onChange={(e) => setForm({ ...form, attendeeEmail: e.target.value })} placeholder="you@example.com" /></div></label>
          <div className="registration-section-title quantity-title"><span>2</span><div><h3>Number of tickets</h3><p>You can book up to {Math.min(6, available)} tickets in one order.</p></div></div>
          <div className="quantity-selector"><button type="button" onClick={() => setForm({ ...form, quantity: Math.max(1, form.quantity - 1) })} disabled={form.quantity <= 1}><Minus size={18} /></button><div><strong>{form.quantity}</strong><span>{form.quantity === 1 ? 'ticket' : 'tickets'}</span></div><button type="button" onClick={() => setForm({ ...form, quantity: Math.min(Math.min(6, available), form.quantity + 1) })} disabled={form.quantity >= Math.min(6, available)}><Plus size={18} /></button></div>
          {error && <div className="form-error">{error}</div>}
          <div className="registration-assurance"><ShieldCheck size={18} /><span>Secure registration · Instant confirmation · Free cancellation</span></div>
          <button className="button button-primary registration-submit" disabled={busy || available === 0}>{busy ? <><span className="spinner" />Confirming your seat…</> : <>Confirm registration<ArrowRight size={18} /></>}</button>
        </form>
        <aside className="order-summary">
          <span className="order-summary-label">ORDER SUMMARY</span>
          <img src={event.image} alt="" />
          <span className="order-category">{event.category}</span>
          <h3>{event.title}</h3>
          <div className="order-event-meta"><span><CalendarDays size={16} />{formatDate(event.date, { weekday: 'short' })} · {formatTime(event.time)}</span><span><Ticket size={16} />{event.venue}, {event.city}</span></div>
          <div className="order-price-lines"><div><span>{formatPrice(event.price)} × {form.quantity}</span><strong>${Number(event.price) * form.quantity}</strong></div><div><span>Booking fee</span><strong className="free-label">Free</strong></div></div>
          <div className="order-total"><span>Total</span><strong>{Number(event.price) === 0 ? 'Free' : `$${Number(event.price) * form.quantity}`}</strong></div>
          <p><Check size={14} />{available} seats currently available</p>
        </aside>
      </div>
    </Modal>
  );
}

export function TicketSuccessModal({ registration, event, open, onClose }) {
  const { notify, DEMO_MODE } = useApp();
  if (!registration || !event) return null;
  return (
    <Modal open={open} onClose={onClose} size="small" hideHeader className="success-modal">
      <div className="success-confetti"><i /><i /><i /><i /><i /><i /></div>
      <div className="success-check"><CheckCircle2 size={38} /></div>
      <h2>You’re going!</h2>
      <p className="success-subtitle">Your spot at <strong>{event.title}</strong> is confirmed.</p>
      <div className="success-ticket">
        <div className="success-ticket-info"><span className="order-summary-label">DIGITAL TICKET</span><h3>{event.title}</h3><p>{formatDate(event.date, { weekday: 'long' })} · {formatTime(event.time)}</p><p>{event.venue} · {event.city}</p><div><span>Ticket</span><strong>{registration.ticketNumber}</strong></div></div>
        <div className="success-qr"><QRCodeSVG value={registration.qrValue} size={112} level="M" includeMargin={false} /><span>Scan at entrance</span></div>
      </div>
      <div className="email-confirmation"><Mail size={18} /><span>{registration.emailSent === false ? 'Confirmation created — email delivery is not configured' : DEMO_MODE ? `Demo confirmation prepared for ${registration.attendeeEmail}; connect SMTP to send real email` : `Confirmation sent to ${registration.attendeeEmail}`}.</span></div>
      <Link to="/tickets" className="button button-primary success-primary" onClick={onClose}><Ticket size={18} />View my ticket</Link>
      <button className="button button-text success-done" onClick={() => { onClose(); notify('Ticket saved. You can find it anytime under My tickets.', 'info'); }}>Done</button>
    </Modal>
  );
}
