const PLANS = [
  {
    id: 'trial_7d',
    name: '7-Day Free Trial',
    badge: 'Free Trial',
    priceInr: 0,
    priceLabel: '₹0 / 7 Days',
    durationDays: 7,
    durationMonths: 0,
    durationLabel: '7 Days',
    description: 'Try full Google Business Profile management risk-free for 7 days.',
    features: [
      'Full GMB Insights & Keyword Tracking',
      'Agency Manager Access Setup',
      '1 Sample AI-Generated GMB Post'
    ]
  },
  {
    id: 'growth_3m',
    name: '3 Month Plan',
    badge: 'Quarterly',
    priceInr: 3999,
    priceLabel: '₹3,999 / 3 Months',
    durationDays: 0,
    durationMonths: 3,
    durationLabel: '3 Months',
    description: '90-day local SEO growth engine built for consistent Google Maps ranking & calls.',
    features: [
      '15 AI-Powered GMB Posts / month',
      '30 Photos & 10 Videos / month',
      'Local Keyword Analysis & Review Replies'
    ]
  },
  {
    id: 'growth_6m',
    name: '6 Month Plan',
    badge: '🚀 2x Growth',
    popular: true,
    priceInr: 7200,
    priceLabel: '₹7,200 / 6 Months',
    durationDays: 0,
    durationMonths: 6,
    durationLabel: '6 Months',
    description: 'Complete GMB optimization, website creation, and real-time replies.',
    features: [
      '25+ AI GMB Posts / month',
      'Unlimited Photos & Videos',
      'Website Creation + Real-time Review Replies'
    ]
  },
  {
    id: 'scale_1y',
    name: '1 Year Plan',
    badge: '💎 10x Growth',
    priceInr: 14000,
    priceLabel: '₹14,000 / 1 Year',
    durationDays: 0,
    durationMonths: 12,
    durationLabel: '1 Year',
    description: 'Maximum annual visibility with monthly & yearly analytics reports.',
    features: [
      'Everything in 6 Month Plan',
      'Monthly & Yearly Analytics Reports',
      'Priority Local SEO & Rank Tracking'
    ]
  }
];

const LEGACY_PLANS = [
  {
    id: 'starter_1m',
    name: 'Starter (Legacy 1 Month)',
    badge: 'Legacy',
    priceInr: 799,
    priceLabel: '₹799 / month',
    durationDays: 0,
    durationMonths: 1,
    durationLabel: '1 Month',
    description: 'Legacy monthly plan.',
    features: []
  }
];

function getAllPlans() {
  return PLANS;
}

function getPlanById(planId) {
  return PLANS.find(p => p.id === planId) || LEGACY_PLANS.find(p => p.id === planId) || null;
}

/**
 * Adds calendar months safely (clamps e.g. Jan 31 + 1 month -> Feb 28/29 instead of spilling to March)
 */
function addCalendarMonths(date, months) {
  const result = new Date(date.getTime());
  const originalDay = result.getDate();
  result.setMonth(result.getMonth() + months);
  if (result.getDate() < originalDay) {
    result.setDate(0);
  }
  return result;
}

/**
 * Calculates activation and expiry timestamps for a given plan
 */
function calculatePlanDates(plan, startDate = new Date()) {
  const start = startDate instanceof Date ? new Date(startDate.getTime()) : new Date(startDate);
  let end;
  if (plan.durationDays && plan.durationDays > 0) {
    end = new Date(start.getTime() + plan.durationDays * 86400000);
  } else {
    end = addCalendarMonths(start, plan.durationMonths || 1);
  }
  return {
    activatedAt: start.toISOString(),
    expiresAt: end.toISOString()
  };
}

/**
 * Enriches a stored subscription record with live status, days remaining, and progress percentage.
 * Dates are only active/computed once status is ACTIVE (or EXPIRED); PENDING plans keep dates empty.
 */
function computeSubscriptionStatus(sub, nowMs = Date.now()) {
  if (!sub || !sub.planId) return null;

  const rawStatus = String(sub.status || 'PENDING').toUpperCase();

  if (rawStatus === 'PENDING' || !sub.activatedAt || !sub.expiresAt) {
    return {
      ...sub,
      status: rawStatus === 'ACTIVE' ? 'PENDING' : rawStatus,
      isPending: rawStatus === 'PENDING' || !sub.activatedAt || !sub.expiresAt,
      isActive: false,
      isExpired: false,
      activatedAt: '',
      expiresAt: '',
      daysRemaining: null,
      totalDays: 0,
      progressPercent: 0
    };
  }

  const startMs = new Date(sub.activatedAt).getTime();
  const endMs = new Date(sub.expiresAt).getTime();
  const totalMs = Math.max(1, endMs - startMs);
  const remainingMs = Math.max(0, endMs - nowMs);
  const elapsedMs = Math.max(0, Math.min(totalMs, nowMs - startMs));

  const isExpired = nowMs >= endMs;
  const effectiveStatus = (rawStatus === 'ACTIVE' && isExpired) ? 'EXPIRED' : rawStatus;

  const daysRemaining = isExpired ? 0 : Math.ceil(remainingMs / 86400000);
  const totalDays = Math.max(1, Math.round(totalMs / 86400000));
  const progressPercent = Math.min(100, Math.max(0, Math.round((elapsedMs / totalMs) * 100)));

  return {
    ...sub,
    status: effectiveStatus,
    isPending: false,
    isActive: effectiveStatus === 'ACTIVE',
    isExpired,
    daysRemaining,
    totalDays,
    progressPercent
  };
}

module.exports = {
  PLANS,
  getAllPlans,
  getPlanById,
  addCalendarMonths,
  calculatePlanDates,
  computeSubscriptionStatus
};
