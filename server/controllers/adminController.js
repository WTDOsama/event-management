const Event = require('../models/Event');
const Registration = require('../models/Registration');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');

const DAY = 24 * 60 * 60 * 1000;

function activityBuckets(range, now, rows) {
  const monthly = range === '365';
  const count = monthly ? 12 : Number(range);
  const start = monthly
    ? Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1)
    : Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (count - 1));

  return Array.from({ length: count }, (_, index) => {
    const date = new Date(monthly
      ? Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + index, 1)
      : start + index * DAY);
    const key = monthly
      ? `${date.getUTCFullYear()}-${date.getUTCMonth() + 1}`
      : `${date.getUTCFullYear()}-${date.getUTCMonth() + 1}-${date.getUTCDate()}`;
    const match = rows.find((item) => {
      const itemKey = monthly
        ? `${item._id.year}-${item._id.month}`
        : `${item._id.year}-${item._id.month}-${item._id.day}`;
      return itemKey === key;
    });
    return {
      label: monthly
        ? date.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' })
        : range === '7'
          ? date.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })
          : String(date.getUTCDate()),
      registrations: match?.registrations || 0,
    };
  });
}

const getAdminStats = asyncHandler(async (req, res) => {
  const range = ['7', '30', '365'].includes(String(req.query.range)) ? String(req.query.range) : '365';
  const now = new Date();
  const start = range === '365'
    ? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1))
    : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (Number(range) - 1)));
  const dateGroup = range === '365'
    ? { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } }
    : { year: { $year: '$createdAt' }, month: { $month: '$createdAt' }, day: { $dayOfMonth: '$createdAt' } };

  const [totals] = await Event.aggregate([{
    $group: {
      _id: null,
      totalEvents: { $sum: 1 },
      totalRegistrations: { $sum: '$registeredCount' },
      totalCapacity: { $sum: '$capacity' },
      totalRevenue: { $sum: { $multiply: ['$registeredCount', '$price'] } },
    },
  }]);
  const [statusCounts, categoryData, recentRegistrations, userCount, activity] = await Promise.all([
    Registration.aggregate([{ $group: { _id: '$status', count: { $sum: '$quantity' } } }]),
    Event.aggregate([
      { $group: { _id: '$category', registrations: { $sum: '$registeredCount' }, events: { $sum: 1 } } },
      { $sort: { registrations: -1 } },
    ]),
    Registration.find({ status: { $ne: 'cancelled' } }).populate('user', 'name email').populate('event', 'title date price').sort({ createdAt: -1 }).limit(8),
    User.countDocuments(),
    Registration.aggregate([
      { $match: { createdAt: { $gte: start }, status: { $ne: 'cancelled' } } },
      { $group: { _id: dateGroup, registrations: { $sum: '$quantity' } } },
      { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 } },
    ]),
  ]);

  res.json({
    range,
    totals: {
      events: totals?.totalEvents || 0,
      registrations: totals?.totalRegistrations || 0,
      capacity: totals?.totalCapacity || 0,
      revenue: totals?.totalRevenue || 0,
      occupancy: totals?.totalCapacity ? Math.round((totals.totalRegistrations / totals.totalCapacity) * 100) : 0,
      users: userCount,
    },
    statusCounts: statusCounts.map((item) => ({ status: item._id, count: item.count })),
    categoryData: categoryData.map((item) => ({ category: item._id, registrations: item.registrations, events: item.events })),
    recentRegistrations,
    activity: activityBuckets(range, now, activity),
  });
});

module.exports = { getAdminStats };
