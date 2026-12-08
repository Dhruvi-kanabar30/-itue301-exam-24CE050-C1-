const Hub = require('../models/Hub');
const cache = require('../config/cache');

const HUBS_CACHE_KEY = 'hubs:all';

/**
 * GET /api/v1/hubs
 * Returns all hubs, using node-cache with a 60-second TTL.
 * Sets X-Cache header to HIT or MISS.
 */
const getHubs = async (req, res, next) => {
  try {
    const cachedHubs = cache.get(HUBS_CACHE_KEY);

    if (cachedHubs) {
      res.set('X-Cache', 'HIT');
      return res.status(200).json({
        success: true,
        data: cachedHubs,
      });
    }

    const hubs = await Hub.find().sort({ city: 1, name: 1 }).lean();
    cache.set(HUBS_CACHE_KEY, hubs);

    res.set('X-Cache', 'MISS');
    return res.status(200).json({
      success: true,
      data: hubs,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/v1/hubs/:id
 * Updates a hub and invalidates the "hubs:all" cache entry.
 */
const updateHub = async (req, res, next) => {
  try {
    const { name, city, pincode, isOperational } = req.body;
    const updates = {};

    if (name !== undefined) updates.name = name;
    if (city !== undefined) updates.city = city;
    if (pincode !== undefined) updates.pincode = pincode;
    if (isOperational !== undefined) updates.isOperational = isOperational;

    const updatedHub = await Hub.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    if (!updatedHub) {
      return res.status(404).json({
        success: false,
        message: 'Hub not found.',
      });
    }

    // Invalidate cached hub list so next GET reflects updated hub state
    cache.del(HUBS_CACHE_KEY);

    return res.status(200).json({
      success: true,
      data: updatedHub,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getHubs, updateHub };
