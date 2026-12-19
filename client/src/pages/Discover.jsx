import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight,
  Clock3, Filter, MapPin, Search, SlidersHorizontal, Sparkles, Ticket,
  TrendingUp, UsersRound, X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { categories } from '../data/events';
import EventCard, { CategoryIcon } from '../components/EventCard';
import { formatDate, formatPrice, formatTime, getDateParts, isPastEvent, seatsLeft } from '../utils/format';

const PAGE_SIZE = 6;

export default function Discover() {
  const { events, registrations, user, notify, DEMO_MODE } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [timeframe, setTimeframe] = useState('upcoming');
  const [price, setPrice] = useState('all');
  const [sort, setSort] = useState('recommended');
  const [page, setPage] = useState(1);
  const [email, setEmail] = useState('');
  const search = searchParams.get('search') || '';
  const city = searchParams.get('city') || '';
  const activeCategory = searchParams.get('category') || 'All events';

  const updateParam = (key, value, defaultValue = '') => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === defaultValue) next.delete(key); else next.set(key, value);
    setSearchParams(next);
  };

  const filteredEvents = useMemo(() => {
    const query = search.toLowerCase().trim();
    const result = events.filter((event) => {
      if (event.status === 'draft') return false;
      const matchesSearch = !query || [event.title, event.description, event.category, event.city, event.venue].join(' ').toLowerCase().includes(query);
      const matchesCategory = activeCategory === 'All events' || event.category === activeCategory;
      const matchesCity = !city || event.city === city;
      const matchesTime = timeframe === 'all' || (timeframe === 'past' ? isPastEvent(event) : !isPastEvent(event));
      const matchesPrice = price === 'all' || (price === 'free' ? Number(event.price) === 0 : Number(event.price) > 0);
      return matchesSearch && matchesCategory && matchesCity && matchesTime && matchesPrice;
    });
    return result.sort((a, b) => {
      if (sort === 'date') return new Date(a.date) - new Date(b.date);
      if (sort === 'popular') return b.registeredCount - a.registeredCount;
      if (sort === 'price-low') return a.price - b.price;
      if (sort === 'price-high') return b.price - a.price;
      return Number(b.featured) - Number(a.featured) || b.registeredCount - a.registeredCount;
    });
  }, [events, search, activeCategory, city, timeframe, price, sort]);

  useEffect(() => { setPage(1); }, [search, activeCategory, city, timeframe, price, sort]);
  const totalPages = Math.max(1, Math.ceil(filteredEvents.length / PAGE_SIZE));
  const visibleEvents = filteredEvents.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const featured = events.find((event) => event.featured && !isPastEvent(event)) || events.find((event) => !isPastEvent(event));
  const myUpcoming = registrations.filter((registration) => registration.status === 'confirmed' && registrations && events.find((event) => event.id === registration.eventId && !isPastEvent(event))).map((registration) => ({ registration, event: events.find((event) => event.id === registration.eventId) })).sort((a, b) => new Date(a.event.date) - new Date(b.event.date));
  const trending = events.filter((event) => !isPastEvent(event)).sort((a, b) => b.registeredCount - a.registeredCount).slice(0, 3);
  const hasFilters = search || city || activeCategory !== 'All events' || timeframe !== 'upcoming' || price !== 'all';
  const showHero = !hasFilters && featured;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  function clearFilters() {
    setSearchParams({});
    setTimeframe('upcoming');
    setPrice('all');
    setSort('recommended');
  }

  function subscribe(event) {
    event.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return notify('Enter a valid email to join the newsletter.', 'error');
    notify('Demo only: this signup was not saved or sent.', 'info');
    setEmail('');
  }

  return (
    <div className="discover-page page-container">
      <section className="welcome-row">
        <div><p className="page-eyebrow">{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase()}</p><h1>{greeting}, {user?.name?.split(' ')[0] || 'explorer'} <span className="wave">👋</span></h1><p>Find something worth showing up for.</p></div>
        <Link to="/create" className="button button-secondary welcome-create"><span>＋</span>Create an event</Link>
      </section>

      {showHero && <section className="featured-hero">
        <img src={featured.image} alt="Conference audience at the Future of AI Summit" className="featured-hero-image" />
        <div className="featured-hero-overlay" />
        <div className="featured-hero-content">
          <div className="featured-label"><Sparkles size={14} />FEATURED EXPERIENCE</div>
          <span className="hero-category">{featured.category} · {featured.city}</span>
          <h2>{featured.title}</h2>
          <p>{featured.description}</p>
          <div className="hero-meta"><span><CalendarDays size={17} />{formatDate(featured.date, { weekday: 'short' })}</span><span><Clock3 size={17} />{formatTime(featured.time)}</span><span><MapPin size={17} />{featured.venue}</span></div>
          <div className="hero-actions"><Link to={`/events/${featured.id}`} className="button button-white">Get your ticket<ArrowRight size={18} /></Link><span className="hero-price">From <strong>{formatPrice(featured.price)}</strong></span></div>
        </div>
        <div className="hero-social-proof"><div className="avatar-stack"><span>JM</span><span>SK</span><span>AL</span><span>+</span></div><div><strong>{featured.registeredCount} people are going</strong><span>Join a community of curious minds</span></div></div>
        <div className="hero-date-card"><span>{getDateParts(featured.date).month}</span><strong>{getDateParts(featured.date).day}</strong><small>{getDateParts(featured.date).weekday}</small></div>
      </section>}

      <section className="category-section">
        <div className="section-heading compact-heading"><div><h2>Explore by interest</h2><p>Whatever you’re into, there’s a room for you.</p></div></div>
        <div className="category-chips">{categories.map((category) => <button key={category.slug} className={`category-chip ${activeCategory === category.name ? 'active' : ''}`} onClick={() => updateParam('category', category.name, 'All events')} style={activeCategory === category.name ? { '--category-color': category.color } : {}}><CategoryIcon category={category.name === 'All events' ? 'all' : category.name} size={17} /><span>{category.name}</span>{activeCategory === category.name && <Check size={14} />}</button>)}</div>
      </section>

      <div className="discover-content-grid">
        <section className="events-section">
          <div className="events-toolbar">
            <div><h2>{timeframe === 'past' ? 'Past events' : search ? 'Search results' : 'Upcoming events'}</h2><span>{filteredEvents.length} {filteredEvents.length === 1 ? 'experience' : 'experiences'}{search && ` for “${search}”`}</span></div>
            <div className="events-toolbar-actions"><button className={`button button-filter ${filtersOpen ? 'active' : ''}`} onClick={() => setFiltersOpen(!filtersOpen)}><SlidersHorizontal size={17} />Filters{(city || price !== 'all' || timeframe !== 'upcoming') && <i />}</button><label className="sort-select"><span>Sort:</span><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="recommended">Recommended</option><option value="date">Date</option><option value="popular">Most popular</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select><ChevronDown size={14} /></label></div>
          </div>
          {filtersOpen && <div className="filter-panel">
            <div className="filter-group"><label>City</label><select value={city} onChange={(event) => updateParam('city', event.target.value)}><option value="">All cities</option>{[...new Set(events.map((event) => event.city))].map((item) => <option key={item}>{item}</option>)}</select></div>
            <div className="filter-group"><label>When</label><div className="segmented-control">{['upcoming', 'past', 'all'].map((item) => <button key={item} className={timeframe === item ? 'active' : ''} onClick={() => setTimeframe(item)}>{item === 'all' ? 'Any date' : item[0].toUpperCase() + item.slice(1)}</button>)}</div></div>
            <div className="filter-group"><label>Price</label><div className="segmented-control">{[['all', 'Any'], ['free', 'Free'], ['paid', 'Paid']].map(([value, label]) => <button key={value} className={price === value ? 'active' : ''} onClick={() => setPrice(value)}>{label}</button>)}</div></div>
            <button className="clear-filters" onClick={clearFilters}><X size={15} />Clear all</button>
          </div>}
          {activeCategory !== 'All events' && <div className="active-filter-row"><span>Showing <strong>{activeCategory}</strong></span><button onClick={() => updateParam('category', 'All events', 'All events')}>Clear <X size={13} /></button></div>}
          {visibleEvents.length > 0 ? <div className="events-grid">{visibleEvents.map((event) => <EventCard key={event.id} event={event} />)}</div> : <div className="empty-state"><div className="empty-state-icon"><Search size={30} /></div><h3>No events found</h3><p>Try a different search or clear your filters to see more experiences.</p><button className="button button-primary" onClick={clearFilters}>Clear all filters</button></div>}
          {totalPages > 1 && <div className="pagination"><button onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1}><ChevronLeft size={17} />Previous</button><div>{Array.from({ length: totalPages }, (_, index) => index + 1).map((number) => <button key={number} className={page === number ? 'active' : ''} onClick={() => setPage(number)}>{number}</button>)}</div><button onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page === totalPages}>Next<ChevronRight size={17} /></button></div>}
        </section>

        <aside className="discover-sidebar">
          <section className="schedule-card dashboard-card">
            <div className="dashboard-card-heading"><div><h3>Your schedule</h3><p>Coming up next</p></div><Link to="/tickets">View all</Link></div>
            {myUpcoming.length > 0 ? <div className="schedule-list">{myUpcoming.slice(0, 2).map(({ registration, event }) => { const date = getDateParts(event.date); return <Link to="/tickets" className="schedule-item" key={registration.id}><div className="schedule-date"><span>{date.month}</span><strong>{date.day}</strong></div><div><h4>{event.title}</h4><p><Clock3 size={13} />{formatTime(event.time)} · {event.city}</p><span className="schedule-ticket"><Ticket size={12} />{registration.ticketNumber}</span></div></Link>; })}</div> : <div className="schedule-empty"><CalendarDays size={25} /><p>No upcoming plans yet.</p><Link to="/">Find an event</Link></div>}
            <Link to="/tickets" className="schedule-footer">Open my calendar<ArrowRight size={15} /></Link>
          </section>

          <section className="trending-card dashboard-card">
            <div className="dashboard-card-heading"><div><h3>Trending this week</h3><p>Popular with the community</p></div><span className="trending-icon"><TrendingUp size={18} /></span></div>
            <div className="trending-list">{trending.map((event, index) => <Link to={`/events/${event.id}`} className="trending-item" key={event.id}><span className="trending-rank">0{index + 1}</span><img src={event.image} alt="" /><div><h4>{event.title}</h4><p>{formatDate(event.date)} · {event.city}</p><span>{formatPrice(event.price)} <i>·</i> {event.registeredCount} going</span></div></Link>)}</div>
          </section>

          {DEMO_MODE && <section className="newsletter-card">
            <div className="newsletter-icon"><Sparkles size={21} /></div><h3>Never miss a moment.</h3><p>A handpicked list of great events, delivered every Thursday.</p><form onSubmit={subscribe}><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Your email address" aria-label="Newsletter email" /><button aria-label="Subscribe"><ArrowRight size={18} /></button></form><small>Demo only — no email is sent or stored.</small>
          </section>}
        </aside>
      </div>
    </div>
  );
}
