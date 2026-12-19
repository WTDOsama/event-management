import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { demoUser, seedEvents, seedRegistrations } from '../data/events';
import { isPastEvent, makeTicketNumber, seatsLeft } from '../utils/format';
import { api } from '../services/api';
import { getEventEnd, getEventStart } from '../utils/timezone';

const AppContext = createContext(null);
export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE !== 'false';

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : JSON.parse(value);
  } catch {
    return fallback;
  }
}

const normalizeDate = (value) => (value ? String(value).slice(0, 10) : value);

const normalizeEvent = (event) => ({
  ...event,
  id: event.id || event._id,
  date: normalizeDate(event.date),
  endDate: normalizeDate(event.endDate) || normalizeDate(event.date),
  timezone: event.timezone || 'UTC',
  startAt: event.startAt,
  endAt: event.endAt,
  organizerId: event.organizerId || event.organizer?._id || event.organizer,
  organizer: typeof event.organizer === 'object' && event.organizer !== null
    ? {
      name: event.organizer.name,
      initials: event.organizer.initials || event.organizer.name?.slice(0, 2).toUpperCase(),
      handle: event.organizer.handle,
    }
    : { name: 'Gatherly Organizer', initials: 'GO' },
});

const normalizeRegistration = (registration) => ({
  ...registration,
  id: registration.id || registration._id,
  eventId: registration.eventId || registration.event?._id || registration.event,
  userId: registration.userId || registration.user?._id || registration.user,
  registeredAt: registration.registeredAt || registration.createdAt,
  event: registration.event && typeof registration.event === 'object'
    ? normalizeEvent(registration.event)
    : registration.event,
});

export function AppProvider({ children }) {
  const [user, setUser] = useState(() => readStorage('gatherly_user', DEMO_MODE ? demoUser : null));
  const [events, setEvents] = useState(() => (DEMO_MODE ? readStorage('gatherly_events', seedEvents) : []));
  const [registrations, setRegistrations] = useState(() => (DEMO_MODE ? readStorage('gatherly_registrations', seedRegistrations) : []));
  const [toasts, setToasts] = useState([]);
  const [authModal, setAuthModal] = useState({ open: false, mode: 'login' });
  const [loading, setLoading] = useState(!DEMO_MODE);

  useEffect(() => {
    if (DEMO_MODE) localStorage.setItem('gatherly_user', JSON.stringify(user));
  }, [user]);
  useEffect(() => {
    if (DEMO_MODE) localStorage.setItem('gatherly_events', JSON.stringify(events));
  }, [events]);
  useEffect(() => {
    if (DEMO_MODE) localStorage.setItem('gatherly_registrations', JSON.stringify(registrations));
  }, [registrations]);

  const notify = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((current) => [...current, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);
  const openAuth = useCallback((mode = 'login') => setAuthModal({ open: true, mode }), []);
  const closeAuth = useCallback(() => setAuthModal((current) => ({ ...current, open: false })), []);

  useEffect(() => {
    if (DEMO_MODE) return undefined;
    let active = true;

    async function load() {
      try {
        const eventData = await api.get('/events?timeframe=all&limit=50');
        const publicEvents = (eventData.events || eventData).map(normalizeEvent);
        if (active) setEvents(publicEvents);
        const token = localStorage.getItem('gatherly_token');
        if (!token) {
          if (active) setUser(null);
          localStorage.removeItem('gatherly_user');
          return;
        }

        const [profile, myRegistrations] = await Promise.all([
          api.get('/auth/me'),
          api.get('/registrations/my'),
        ]);
        const currentUser = profile.user || profile;
        let managedEvents = [];
        if (['organizer', 'admin'].includes(currentUser.role)) {
          const managedData = await api.get('/events/mine/list').catch(() => ({ events: [] }));
          managedEvents = (managedData.events || []).map(normalizeEvent);
        }
        if (active) {
          const merged = new Map([...publicEvents, ...managedEvents].map((event) => [event.id, event]));
          setEvents([...merged.values()]);
          setUser(currentUser);
          setRegistrations((myRegistrations.registrations || myRegistrations).map(normalizeRegistration));
        }
      } catch (error) {
        if (error.status === 401) {
          localStorage.removeItem('gatherly_token');
          localStorage.removeItem('gatherly_user');
          if (active) setUser(null);
        }
        if (active) notify(error.message, 'error');
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => { active = false; };
  }, [notify]);

  async function login(email, password) {
    if (DEMO_MODE) {
      const isDemoAccount = email.toLowerCase() === demoUser.email;
      const name = isDemoAccount
        ? demoUser.name
        : email.split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
      const loggedInUser = isDemoAccount
        ? demoUser
        : { ...demoUser, id: `user-${Date.now()}`, name, email, initials: name.slice(0, 2).toUpperCase(), role: 'attendee' };
      setUser(loggedInUser);
      closeAuth();
      notify(`Welcome back, ${loggedInUser.name.split(' ')[0]}!`);
      return loggedInUser;
    }

    const data = await api.post('/auth/login', { email, password });
    localStorage.setItem('gatherly_token', data.token);
    localStorage.setItem('gatherly_user', JSON.stringify(data.user));
    const myRegistrations = await api.get('/registrations/my').catch(() => ({ registrations: [] }));
    let managedEvents = [];
    if (['organizer', 'admin'].includes(data.user.role)) {
      const managedData = await api.get('/events/mine/list').catch(() => ({ events: [] }));
      managedEvents = (managedData.events || []).map(normalizeEvent);
    }
    setUser(data.user);
    setRegistrations((myRegistrations.registrations || []).map(normalizeRegistration));
    setEvents((current) => [...new Map([...current, ...managedEvents].map((event) => [event.id, event])).values()]);
    closeAuth();
    notify(`Welcome back, ${data.user.name.split(' ')[0]}!`);
    return data.user;
  }

  async function register(name, email, password) {
    if (DEMO_MODE) {
      const newUser = {
        ...demoUser,
        id: `user-${Date.now()}`,
        name,
        email,
        initials: name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase(),
        role: 'attendee',
      };
      setUser(newUser);
      setRegistrations([]);
      closeAuth();
      notify('Your account is ready. Welcome to Gatherly!');
      return newUser;
    }
    const data = await api.post('/auth/register', { name, email, password });
    localStorage.setItem('gatherly_token', data.token);
    localStorage.setItem('gatherly_user', JSON.stringify(data.user));
    setUser(data.user);
    setRegistrations([]);
    closeAuth();
    notify('Your account is ready. Welcome to Gatherly!');
    return data.user;
  }

  function logout() {
    localStorage.removeItem('gatherly_token');
    setUser(null);
    if (!DEMO_MODE) setRegistrations([]);
    notify('You have been logged out.', 'info');
  }

  async function updateProfile(updates) {
    if (DEMO_MODE) {
      setUser((current) => ({
        ...current,
        ...updates,
        initials: updates.name
          ? updates.name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()
          : current.initials,
      }));
      notify('Profile updated successfully.');
      return;
    }
    const data = await api.put('/auth/profile', updates);
    setUser(data.user);
    localStorage.setItem('gatherly_user', JSON.stringify(data.user));
    notify('Profile updated successfully.');
  }

  async function addEvent(eventData) {
    if (!user) {
      openAuth('login');
      throw new Error('Please log in to create an event.');
    }
    if (DEMO_MODE) {
      const newEvent = {
        ...eventData,
        id: `evt-${Date.now()}`,
        capacity: Number(eventData.capacity),
        price: Number(eventData.price),
        startAt: getEventStart(eventData).toISOString(),
        endAt: getEventEnd(eventData).toISOString(),
        registeredCount: 0,
        organizerId: user.id,
        organizer: {
          name: user.name,
          initials: user.initials,
          handle: `@${user.name.toLowerCase().replaceAll(' ', '')}`,
        },
        rating: 0,
        reviews: 0,
        tags: eventData.tags || [eventData.category],
        agenda: eventData.agenda || [],
        createdAt: new Date().toISOString(),
      };
      setEvents((current) => [newEvent, ...current]);
      notify(eventData.status === 'draft' ? 'Event saved as a draft.' : 'Your event is live!');
      return newEvent;
    }
    const data = await api.post('/events', eventData);
    if (data.userRole && user.role !== data.userRole) {
      setUser((current) => {
        const updated = { ...current, role: data.userRole };
        localStorage.setItem('gatherly_user', JSON.stringify(updated));
        return updated;
      });
    }
    const newEvent = normalizeEvent(data.event || data);
    setEvents((current) => [newEvent, ...current]);
    notify('Your event has been created.');
    return newEvent;
  }

  async function updateEvent(id, updates) {
    if (DEMO_MODE) {
      setEvents((current) => current.map((event) => {
        if (event.id !== id) return event;
        const updated = {
          ...event,
          ...updates,
          capacity: Number(updates.capacity ?? event.capacity),
          price: Number(updates.price ?? event.price),
        };
        return { ...updated, startAt: getEventStart(updated).toISOString(), endAt: getEventEnd(updated).toISOString() };
      }));
      notify('Event changes saved.');
      return;
    }
    const data = await api.put(`/events/${id}`, updates);
    const updated = normalizeEvent(data.event || data);
    setEvents((current) => current.map((event) => (event.id === id ? updated : event)));
    notify('Event changes saved.');
  }

  async function deleteEvent(id) {
    if (DEMO_MODE) {
      setEvents((current) => current.filter((event) => event.id !== id));
      setRegistrations((current) => current.filter((registration) => registration.eventId !== id));
      notify('Event deleted.', 'info');
      return;
    }
    await api.delete(`/events/${id}`);
    setEvents((current) => current.filter((event) => event.id !== id));
    notify('Event deleted.', 'info');
  }

  async function registerForEvent(eventId, attendee) {
    if (!user) {
      openAuth('login');
      throw new Error('Please log in to register for this event.');
    }
    const quantity = Number(attendee.quantity || 1);
    if (DEMO_MODE) {
      const event = events.find((item) => item.id === eventId);
      if (!event) throw new Error('This event could not be found.');
      if (isPastEvent(event)) throw new Error('Registration for past events is closed.');
      const duplicate = registrations.some((registration) => (
        registration.eventId === eventId
        && registration.userId === user.id
        && ['confirmed', 'checked-in'].includes(registration.status)
      ));
      if (duplicate) throw new Error('You already have a ticket for this event.');
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 6 || quantity > seatsLeft(event)) {
        throw new Error(`Only ${seatsLeft(event)} seats are available.`);
      }
      let ticketNumber = makeTicketNumber();
      while (registrations.some((registration) => registration.ticketNumber === ticketNumber)) {
        ticketNumber = makeTicketNumber();
      }
      const registration = {
        id: `reg-${Date.now()}`,
        userId: user.id,
        eventId,
        attendeeName: attendee.attendeeName,
        attendeeEmail: attendee.attendeeEmail,
        quantity,
        ticketNumber,
        qrValue: `GATHERLY:${ticketNumber}:${eventId}:${user.id}`,
        status: 'confirmed',
        registeredAt: new Date().toISOString(),
        emailSent: true,
      };
      setRegistrations((current) => [registration, ...current]);
      setEvents((current) => current.map((item) => (item.id === eventId
        ? { ...item, registeredCount: item.registeredCount + quantity }
        : item)));
      return { ...registration, emailSent: true };
    }

    const data = await api.post('/registrations', { eventId, ...attendee, quantity });
    const registration = normalizeRegistration(data.registration || data);
    setRegistrations((current) => [registration, ...current.filter((item) => item.id !== registration.id)]);
    setEvents((current) => current.map((item) => (item.id === eventId
      ? { ...item, registeredCount: item.registeredCount + quantity }
      : item)));
    return { ...registration, emailSent: data.emailSent };
  }

  async function cancelRegistration(id) {
    const registration = registrations.find((item) => item.id === id);
    if (!registration) throw new Error('Ticket not found.');
    if (registration.status === 'checked-in') throw new Error('Checked-in tickets cannot be cancelled.');
    if (DEMO_MODE) {
      setRegistrations((current) => current.map((item) => (item.id === id
        ? { ...item, status: 'cancelled', cancelledAt: new Date().toISOString() }
        : item)));
      if (registration.status === 'confirmed') {
        setEvents((current) => current.map((event) => (event.id === registration.eventId
          ? { ...event, registeredCount: Math.max(0, event.registeredCount - registration.quantity) }
          : event)));
      }
      notify('Registration cancelled. The seats are available again.', 'info');
      return;
    }
    await api.delete(`/registrations/${id}`);
    setRegistrations((current) => current.map((item) => (item.id === id ? { ...item, status: 'cancelled' } : item)));
    setEvents((current) => current.map((event) => (event.id === registration.eventId
      ? { ...event, registeredCount: Math.max(0, event.registeredCount - registration.quantity) }
      : event)));
    notify('Registration cancelled.', 'info');
  }

  async function checkInAttendee(id) {
    if (DEMO_MODE) {
      setRegistrations((current) => current.map((item) => (item.id === id
        ? { ...item, status: 'checked-in', checkedInAt: new Date().toISOString() }
        : item)));
      notify('Attendee checked in successfully.');
      return;
    }
    await api.patch(`/registrations/${id}/check-in`, {});
    setRegistrations((current) => current.map((item) => (item.id === id ? { ...item, status: 'checked-in' } : item)));
    notify('Attendee checked in successfully.');
  }

  function resetDemo() {
    localStorage.removeItem('gatherly_events');
    localStorage.removeItem('gatherly_registrations');
    localStorage.removeItem('gatherly_user');
    localStorage.removeItem('gatherly_saved');
    localStorage.removeItem('gatherly_preferences');
    window.location.reload();
  }

  const value = {
    user,
    events,
    registrations,
    toasts,
    authModal,
    loading,
    DEMO_MODE,
    notify,
    dismissToast,
    openAuth,
    closeAuth,
    login,
    register,
    logout,
    updateProfile,
    addEvent,
    updateEvent,
    deleteEvent,
    registerForEvent,
    cancelRegistration,
    checkInAttendee,
    resetDemo,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider');
  return context;
}
