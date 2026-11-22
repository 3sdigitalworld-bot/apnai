// High-fidelity mock data mimicking Google Business Profile APIs

const MOCK_BUSINESSES = [
  {
    locationId: 'loc_982741982',
    accountName: 'accounts/109482910482',
    locationName: 'locations/loc_982741982',
    title: 'SmileCraft Dental & Implant Center',
    primaryCategory: 'Dentist & Dental Clinic',
    storefrontAddress: '450 Lexington Ave, Suite 1200, New York, NY 10017',
    primaryPhone: '+1 (212) 555-0198',
    websiteUri: 'https://smilecraftdental.example.com',
    rating: 4.9,
    reviewCount: 348,
    status: 'VERIFIED',
    managerAccessStatus: {
      granted: false,
      role: 'NONE',
      managerEmail: '',
      grantedAt: null
    },
    keywords: [
      { keyword: 'dentist near me', impressions: 1840, type: 'Discovery', growth: '+14%' },
      { keyword: 'emergency dentist open now', impressions: 1220, type: 'Discovery', growth: '+28%' },
      { keyword: 'smilecraft dental', impressions: 890, type: 'Direct', growth: '+6%' },
      { keyword: 'teeth whitening cost nyc', impressions: 760, type: 'Discovery', growth: '+19%' },
      { keyword: 'invisalign certified doctor', impressions: 640, type: 'Discovery', growth: '+33%' },
      { keyword: 'dental implants specialist', impressions: 580, type: 'Discovery', growth: '+12%' },
      { keyword: 'root canal therapy near me', impressions: 490, type: 'Discovery', growth: '+8%' },
      { keyword: 'best cosmetic dentist midtown', impressions: 410, type: 'Discovery', growth: '+22%' },
      { keyword: 'family pediatric dentist', impressions: 350, type: 'Discovery', growth: '+5%' },
      { keyword: 'dr robert smilecraft', impressions: 290, type: 'Branded', growth: '+15%' }
    ],
    posts: [
      {
        id: 'post_101',
        topicType: 'OFFER',
        summary: '✨ Brighten your smile this season! We are offering 20% off professional in-office teeth whitening for all new patients through November.',
        createTime: '2026-11-10T14:30:00Z',
        actionType: 'BOOK',
        url: 'https://smilecraftdental.example.com/book',
        couponCode: 'SMILE20',
        mediaUrl: 'https://images.unsplash.com/photo-1588776814546-1ffcf47267a5?w=600&auto=format&fit=crop&q=80',
        searchViews: 412,
        actionsTaken: 28
      },
      {
        id: 'post_102',
        topicType: 'STANDARD',
        summary: '🦷 Did you know? Routine dental cleanings prevent gum disease and preserve long-term oral health. Schedule your 6-month checkup today.',
        createTime: '2026-11-03T09:15:00Z',
        actionType: 'LEARN_MORE',
        url: 'https://smilecraftdental.example.com/checkup',
        mediaUrl: 'https://images.unsplash.com/photo-1629909613654-28e377c37b09?w=600&auto=format&fit=crop&q=80',
        searchViews: 328,
        actionsTaken: 19
      }
    ]
  },
  {
    locationId: 'loc_541982301',
    accountName: 'accounts/109482910482',
    locationName: 'locations/loc_541982301',
    title: 'Urban Crust Artisan Pizza & Craft Bar',
    primaryCategory: 'Pizza Restaurant & Bar',
    storefrontAddress: '782 Broadway, New York, NY 10003',
    primaryPhone: '+1 (212) 555-0144',
    websiteUri: 'https://urbancrustpizza.example.com',
    rating: 4.7,
    reviewCount: 812,
    status: 'VERIFIED',
    managerAccessStatus: {
      granted: true,
      role: 'MANAGER',
      managerEmail: 'vandanatewari83@gmail.com',
      grantedAt: '2026-11-01T10:15:00.000Z'
    },
    keywords: [
      { keyword: 'best pizza near me', impressions: 3420, type: 'Discovery', growth: '+21%' },
      { keyword: 'urban crust pizza', impressions: 2150, type: 'Direct', growth: '+11%' },
      { keyword: 'wood fired pizza greenwich village', impressions: 1480, type: 'Discovery', growth: '+35%' },
      { keyword: 'late night pizza delivery', impressions: 1290, type: 'Discovery', growth: '+18%' },
      { keyword: 'craft cocktail bar broadway', impressions: 940, type: 'Discovery', growth: '+9%' },
      { keyword: 'gluten free pizza crust nyc', impressions: 810, type: 'Discovery', growth: '+42%' },
      { keyword: 'happy hour pizza specials', impressions: 720, type: 'Discovery', growth: '+16%' },
      { keyword: 'outdoor dining italian restaurant', impressions: 650, type: 'Discovery', growth: '+14%' }
    ],
    posts: [
      {
        id: 'post_201',
        topicType: 'OFFER',
        summary: '🍕 Wood-Fired Special: Buy any 2 artisan pizzas and get our famous garlic truffle knots for free all weekend long!',
        createTime: '2026-11-14T17:00:00Z',
        actionType: 'ORDER',
        url: 'https://urbancrustpizza.example.com/order',
        couponCode: 'TRUFFLEKNOTS',
        mediaUrl: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=600&auto=format&fit=crop&q=80',
        searchViews: 890,
        actionsTaken: 74
      },
      {
        id: 'post_202',
        topicType: 'EVENT',
        summary: '🍸 Join us every Thursday for Happy Hour from 4PM - 7PM with $8 craft cocktails and half-price appetizers on the patio.',
        createTime: '2026-11-08T12:00:00Z',
        actionType: 'LEARN_MORE',
        url: 'https://urbancrustpizza.example.com/happy-hour',
        mediaUrl: 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=600&auto=format&fit=crop&q=80',
        searchViews: 654,
        actionsTaken: 43
      }
    ]
  }
];

// Generate deterministic daily metrics for any number of days back
function generateDailyTimeSeries(locationId, days = 30) {
  const isDental = locationId === 'loc_982741982';
  const baseCalls = isDental ? 16 : 8;
  const baseDirections = isDental ? 18 : 42;
  const baseWebsite = isDental ? 28 : 36;
  const baseBookings = isDental ? 9 : 14;

  const series = [];
  const now = new Date();

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    const dayOfWeek = d.getDay(); // 0 is Sunday, 6 is Saturday

    // Weekend multipliers (restaurants peak on weekend, clinics peak on weekdays)
    const factor = isDental
      ? (dayOfWeek === 0 || dayOfWeek === 6 ? 0.35 : 1.1 + Math.sin(i * 0.4) * 0.25)
      : (dayOfWeek === 5 || dayOfWeek === 6 ? 1.6 : 0.85 + Math.cos(i * 0.3) * 0.2);

    const calls = Math.max(1, Math.round(baseCalls * factor + (i % 3)));
    const directions = Math.max(2, Math.round(baseDirections * factor + (i % 4)));
    const website = Math.max(3, Math.round(baseWebsite * factor + (i % 5)));
    const bookings = Math.max(0, Math.round(baseBookings * factor + (i % 2)));

    series.push({
      date: dateStr,
      calls,
      directions,
      websiteClicks: website,
      bookings
    });
  }

  // Calculate totals and percentage change (comparing first half vs second half)
  const half = Math.floor(series.length / 2);
  const prevHalf = series.slice(0, half);
  const currHalf = series.slice(half);

  const sumKey = (arr, key) => arr.reduce((acc, curr) => acc + curr[key], 0);

  const totalCalls = sumKey(series, 'calls');
  const prevCalls = sumKey(prevHalf, 'calls');
  const currCalls = sumKey(currHalf, 'calls');
  const callsGrowth = prevCalls > 0 ? Math.round(((currCalls - prevCalls) / prevCalls) * 100) : 0;

  const totalDirections = sumKey(series, 'directions');
  const prevDirections = sumKey(prevHalf, 'directions');
  const currDirections = sumKey(currHalf, 'directions');
  const directionsGrowth = prevDirections > 0 ? Math.round(((currDirections - prevDirections) / prevDirections) * 100) : 0;

  const totalWebsite = sumKey(series, 'websiteClicks');
  const prevWebsite = sumKey(prevHalf, 'websiteClicks');
  const currWebsite = sumKey(currHalf, 'websiteClicks');
  const websiteGrowth = prevWebsite > 0 ? Math.round(((currWebsite - prevWebsite) / prevWebsite) * 100) : 0;

  const totalBookings = sumKey(series, 'bookings');
  const prevBookings = sumKey(prevHalf, 'bookings');
  const currBookings = sumKey(currHalf, 'bookings');
  const bookingsGrowth = prevBookings > 0 ? Math.round(((currBookings - prevBookings) / prevBookings) * 100) : 0;

  return {
    periodDays: days,
    totals: {
      calls: { value: totalCalls, growth: (callsGrowth >= 0 ? '+' : '') + callsGrowth + '%' },
      directions: { value: totalDirections, growth: (directionsGrowth >= 0 ? '+' : '') + directionsGrowth + '%' },
      websiteClicks: { value: totalWebsite, growth: (websiteGrowth >= 0 ? '+' : '') + websiteGrowth + '%' },
      bookings: { value: totalBookings, growth: (bookingsGrowth >= 0 ? '+' : '') + bookingsGrowth + '%' }
    },
    timeSeries: series
  };
}

module.exports = {
  MOCK_BUSINESSES,
  generateDailyTimeSeries
};
