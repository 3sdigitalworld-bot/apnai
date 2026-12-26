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
    ],
    reviews: [
      {
        id: 'rev_101',
        reviewerName: 'Aarav Mehta',
        reviewerPhoto: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80',
        starRating: 5,
        createTime: new Date(Date.now() - 1 * 86400000).toISOString(), // 1 day ago
        comment: 'Outstanding experience! Dr. Miller and the hygienist were incredibly gentle and explained every procedure thoroughly. The clinic is spotless and state-of-the-art.',
        reply: {
          comment: 'Thank you so much Aarav! We are delighted to hear you had a comfortable visit. Looking forward to keeping your smile bright and healthy!',
          updateTime: new Date(Date.now() - 1 * 86400000 + 7200000).toISOString()
        }
      },
      {
        id: 'rev_102',
        reviewerName: 'Sneha Patel',
        reviewerPhoto: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&auto=format&fit=crop&q=80',
        starRating: 5,
        createTime: new Date(Date.now() - 3 * 86400000).toISOString(), // 3 days ago
        comment: 'Had an emergency dental issue on Saturday and they accommodated me immediately. Painless treatment and very transparent pricing with zero surprises.',
        reply: {
          comment: 'We are glad we could help you promptly, Sneha! Thank you for trusting SmileCraft Dental during an emergency.',
          updateTime: new Date(Date.now() - 3 * 86400000 + 10800000).toISOString()
        }
      },
      {
        id: 'rev_103',
        reviewerName: 'Vikram Malhotra',
        reviewerPhoto: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=100&auto=format&fit=crop&q=80',
        starRating: 5,
        createTime: new Date(Date.now() - 5 * 86400000).toISOString(), // 5 days ago
        comment: 'Completed my Invisalign treatment here. The results exceeded my expectations! Staff is warm, professional, and always punctual with appointments.',
        reply: {
          comment: 'Congratulations on your new smile Vikram! It was truly a pleasure working with you throughout your orthodontic journey.',
          updateTime: new Date(Date.now() - 5 * 86400000 + 14400000).toISOString()
        }
      },
      {
        id: 'rev_104',
        reviewerName: 'Ananya Sharma',
        reviewerPhoto: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80',
        starRating: 5,
        createTime: new Date(Date.now() - 9 * 86400000).toISOString(), // 9 days ago
        comment: 'Best dental clinic in midtown! Routine cleanings are quick, comfortable, and they use modern digital imaging instead of uncomfortable impressions.',
        reply: {
          comment: 'Thank you for the wonderful feedback Ananya! We invest in modern digital dentistry to keep our patients as comfortable as possible.',
          updateTime: new Date(Date.now() - 9 * 86400000 + 18000000).toISOString()
        }
      },
      {
        id: 'rev_105',
        reviewerName: 'Rohan Gupta',
        reviewerPhoto: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=80',
        starRating: 4,
        createTime: new Date(Date.now() - 13 * 86400000).toISOString(), // 13 days ago
        comment: 'Very professional doctors and courteous reception. Wait time was about 10 minutes past appointment time, but the doctor spent plenty of time answering all my questions.',
        reply: {
          comment: 'Thank you for your constructive review Rohan! We apologize for the brief wait and appreciate your appreciation of our personalized care.',
          updateTime: new Date(Date.now() - 13 * 86400000 + 7200000).toISOString()
        }
      },
      // Additional reviews to populate 15d and 30d review velocities accurately
      {
        id: 'rev_106',
        reviewerName: 'Kavita Das',
        starRating: 5,
        createTime: new Date(Date.now() - 17 * 86400000).toISOString(),
        comment: 'Gentle and caring team.',
        reply: null
      },
      {
        id: 'rev_107',
        reviewerName: 'Amit Trivedi',
        starRating: 5,
        createTime: new Date(Date.now() - 22 * 86400000).toISOString(),
        comment: 'Excellent clinic environment and hygiene.',
        reply: null
      },
      {
        id: 'rev_108',
        reviewerName: 'Deepak Joshi',
        starRating: 5,
        createTime: new Date(Date.now() - 27 * 86400000).toISOString(),
        comment: 'Highly recommended for dental implants.',
        reply: null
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
    ],
    reviews: [
      {
        id: 'rev_201',
        reviewerName: 'Marcus Chen',
        reviewerPhoto: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80',
        starRating: 5,
        createTime: new Date(Date.now() - 2 * 86400000).toISOString(),
        comment: 'Best sourdough pizza crust in lower Manhattan! The hot honey pepperoni with truffle oil was extraordinary. Great craft beer on draft.',
        reply: {
          comment: 'Cheers Marcus! So glad you enjoyed the hot honey pepperoni. See you again soon for happy hour!',
          updateTime: new Date(Date.now() - 2 * 86400000 + 3600000).toISOString()
        }
      },
      {
        id: 'rev_202',
        reviewerName: 'Pooja Iyer',
        reviewerPhoto: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&auto=format&fit=crop&q=80',
        starRating: 5,
        createTime: new Date(Date.now() - 4 * 86400000).toISOString(),
        comment: 'Hosted our team dinner here on Thursday night. Exceptional outdoor seating ambiance and the burrata salad is a must-try.',
        reply: {
          comment: 'Thank you Pooja! It was a delight hosting your team at Urban Crust. Cheers to many more celebrations!',
          updateTime: new Date(Date.now() - 4 * 86400000 + 7200000).toISOString()
        }
      },
      {
        id: 'rev_203',
        reviewerName: 'David Miller',
        reviewerPhoto: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=80',
        starRating: 4,
        createTime: new Date(Date.now() - 8 * 86400000).toISOString(),
        comment: 'Wood-fired pizza was crispy and delicious. It was busy so drinks took a few extra minutes, but our server was very attentive and made up for it.',
        reply: {
          comment: 'Thanks for the honest feedback David! We appreciate your patience during prime rush and are thrilled you loved the pizza.',
          updateTime: new Date(Date.now() - 8 * 86400000 + 10800000).toISOString()
        }
      },
      {
        id: 'rev_204',
        reviewerName: 'Elena Rostova',
        reviewerPhoto: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80',
        starRating: 5,
        createTime: new Date(Date.now() - 12 * 86400000).toISOString(),
        comment: 'The gluten-free crust is unbelievable—hands down the best in NYC! Even my non-GF friends couldn’t tell the difference.',
        reply: {
          comment: 'That is the highest compliment Elena! We spent months perfecting our gluten-free sourdough recipe. Thank you!',
          updateTime: new Date(Date.now() - 12 * 86400000 + 14400000).toISOString()
        }
      },
      {
        id: 'rev_205',
        reviewerName: 'Kabir Singhania',
        reviewerPhoto: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=100&auto=format&fit=crop&q=80',
        starRating: 5,
        createTime: new Date(Date.now() - 16 * 86400000).toISOString(),
        comment: 'Authentic Neapolitan technique with top quality mozzarella and San Marzano tomatoes. Don’t miss the garlic truffle knots.',
        reply: {
          comment: 'Thank you Kabir! We source our ingredients directly to maintain authentic flavor. Looking forward to your next visit!',
          updateTime: new Date(Date.now() - 16 * 86400000 + 18000000).toISOString()
        }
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

// Demo Facebook Pages & Instagram Business accounts for Demo Sandbox
const MOCK_SOCIAL_PROFILES = {
  facebook: {
    pages: [
      {
        id: 'fb_page_smilecraft_101',
        name: 'SmileCraft Dental & Implant Center',
        category: 'Dentist & Dental Office',
        followersCount: 4820,
        pictureUrl: 'https://images.unsplash.com/photo-1588776814546-1ffcf47267a5?w=150&auto=format&fit=crop&q=80'
      },
      {
        id: 'fb_page_bistro_102',
        name: 'Artisan Hearth Bistro',
        category: 'Italian Restaurant',
        followersCount: 7340,
        pictureUrl: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=150&auto=format&fit=crop&q=80'
      }
    ],
    posts: [
      {
        id: 'fb_post_1',
        platform: 'facebook',
        summary: '🦷 Brighten your smile with 20% OFF digital smile design & teeth whitening this week! Book your slot now.',
        mediaUrl: 'https://images.unsplash.com/photo-1588776814546-1ffcf47267a5?w=600&auto=format&fit=crop&q=80',
        url: 'https://facebook.com/smilecraftdental.example',
        createTime: new Date(Date.now() - 2 * 86400000).toISOString(),
        likesCount: 94,
        commentsCount: 16,
        sharesCount: 11,
        state: 'LIVE'
      },
      {
        id: 'fb_post_2',
        platform: 'facebook',
        summary: '✨ Behind the scenes with our pain-free ultrasonic cleaning technology. Trusted by 1,200+ local families!',
        mediaUrl: 'https://images.unsplash.com/photo-1629909613654-28e377c37b09?w=600&auto=format&fit=crop&q=80',
        url: 'https://facebook.com/smilecraftdental.example',
        createTime: new Date(Date.now() - 6 * 86400000).toISOString(),
        likesCount: 132,
        commentsCount: 24,
        sharesCount: 19,
        state: 'LIVE'
      }
    ]
  },
  instagram: {
    profile: {
      id: 'ig_biz_smilecraft_201',
      username: 'smilecraft.dental',
      name: 'SmileCraft Dental Clinic',
      accountType: 'BUSINESS',
      followersCount: 6490,
      mediaCount: 148,
      profilePictureUrl: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=150&auto=format&fit=crop&q=80'
    },
    posts: [
      {
        id: 'ig_post_1',
        platform: 'instagram',
        summary: '😁 Confidence starts with a healthy smile! Swipe through our latest Invisalign transformation. #DentalCare #SmileMakeover #LocalBusiness',
        mediaUrl: 'https://images.unsplash.com/photo-1606811841689-23dfddce3e95?w=600&auto=format&fit=crop&q=80',
        url: 'https://instagram.com/smilecraft.dental',
        createTime: new Date(Date.now() - 1 * 86400000).toISOString(),
        likesCount: 246,
        commentsCount: 31,
        mediaType: 'IMAGE',
        state: 'LIVE'
      },
      {
        id: 'ig_post_2',
        platform: 'instagram',
        summary: '🦷 3 morning habits dentists actually recommend for stronger enamel. Save this reel for later! #OralHealth #ApnaBusinessAI',
        mediaUrl: 'https://images.unsplash.com/photo-1588776814546-1ffcf47267a5?w=600&auto=format&fit=crop&q=80',
        url: 'https://instagram.com/smilecraft.dental',
        createTime: new Date(Date.now() - 5 * 86400000).toISOString(),
        likesCount: 189,
        commentsCount: 22,
        mediaType: 'IMAGE',
        state: 'LIVE'
      }
    ]
  }
};

function generateMockSocialInsights(platform, days = 30) {
  const factor = Math.max(0.25, days / 30);
  if (platform === 'facebook') {
    return {
      platform: 'facebook',
      followersCount: 4820,
      reach: Math.round(14650 * factor),
      engagements: Math.round(1240 * factor),
      profileViews: Math.round(890 * factor),
      periodDays: days,
      isDemo: true
    };
  }
  return {
    platform: 'instagram',
    followersCount: 6490,
    mediaCount: 148,
    reach: Math.round(21400 * factor),
    engagements: Math.round(1980 * factor),
    profileViews: Math.round(1320 * factor),
    periodDays: days,
    isDemo: true
  };
}

module.exports = {
  MOCK_BUSINESSES,
  MOCK_SOCIAL_PROFILES,
  generateDailyTimeSeries,
  generateMockSocialInsights
};
