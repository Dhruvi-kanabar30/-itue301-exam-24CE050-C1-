const crypto = require('crypto');
const Parcel = require('../models/Parcel');
const Hub = require('../models/Hub');
const Customer = require('../models/Customer');
const parcelEvents = require('../events/parcelEvents');

/**
 * Forward-only status transition map.
 * Prevents backward or skipped transitions.
 */
const VALID_NEXT_STATUS = {
  booked: 'in-transit',
  'in-transit': 'out-for-delivery',
  'out-for-delivery': 'delivered',
};

/**
 * Server-side parcel charge calculation.
 * Base: 50 + 20 * weightKg; Express: multiply by 1.5; round to nearest rupee.
 */
const calculateCharge = (weightKg, serviceType) => {
  let charge = 50 + 20 * Number(weightKg);
  if (serviceType === 'express') {
    charge *= 1.5;
  }
  return Math.round(charge);
};

/**
 * Generates a unique tracking ID in the format SP-<TIMESTAMP36>-<RANDOM6>.
 */
const generateTrackingId = () => {
  const timePart = Date.now().toString(36).toUpperCase();
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `SP-${timePart}-${randomPart}`;
};

/**
 * POST /api/v1/parcels
 * Books a new parcel for the authenticated customer.
 * Ignores any client-supplied charge and emits 'parcel-booked' asynchronously.
 */
const bookParcel = async (req, res, next) => {
  try {
    const { originHubId, destinationCity, weightKg, serviceType } = req.body;

    // Verify origin hub exists and is operational
    const hub = await Hub.findById(originHubId);
    if (!hub) {
      return res.status(404).json({
        success: false,
        message: 'Origin hub not found.',
      });
    }

    if (!hub.isOperational) {
      return res.status(400).json({
        success: false,
        message: `Hub "${hub.name}" is currently non-operational and cannot accept bookings.`,
      });
    }

    const customer = await Customer.findById(req.user.id);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer account not found.',
      });
    }

    const charge = calculateCharge(weightKg, serviceType);
    const trackingId = generateTrackingId();

    const parcel = await Parcel.create({
      trackingId,
      customerId: req.user.id,
      originHubId,
      destinationCity: destinationCity.trim(),
      weightKg: Number(weightKg),
      serviceType,
      charge,
      status: 'booked',
    });

    const populatedParcel = await Parcel.findById(parcel._id).populate('originHubId', 'name city');

    // Emit event asynchronously; HTTP response does NOT wait for listener
    parcelEvents.emit('parcel-booked', {
      trackingId: parcel.trackingId,
      destinationCity: parcel.destinationCity,
      email: customer.email,
    });

    return res.status(201).json({
      success: true,
      data: populatedParcel,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/parcels/my
 * Lists parcels belonging to the logged-in user, sorted newest first,
 * with originHubId populated with name and city.
 */
const getMyParcels = async (req, res, next) => {
  try {
    const parcels = await Parcel.find({ customerId: req.user.id })
      .sort({ createdAt: -1 })
      .populate('originHubId', 'name city');

    return res.status(200).json({
      success: true,
      data: parcels,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/v1/parcels
 * Lists all parcels for agents/admins to manage status updates.
 */
const getAllParcels = async (req, res, next) => {
  try {
    const parcels = await Parcel.find()
      .sort({ createdAt: -1 })
      .populate('originHubId', 'name city')
      .populate('customerId', 'name email');

    return res.status(200).json({
      success: true,
      data: parcels,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/v1/parcels/:id/cancel
 * Cancels a parcel only if it belongs to the user (or admin) and status is "booked".
 */
const cancelParcel = async (req, res, next) => {
  try {
    const parcel = await Parcel.findById(req.params.id).populate('originHubId', 'name city');

    if (!parcel) {
      return res.status(404).json({
        success: false,
        message: 'Parcel not found.',
      });
    }

    if (parcel.customerId.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only cancel your own parcels.',
      });
    }

    if (parcel.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel parcel with status "${parcel.status}". Only booked parcels can be cancelled.`,
      });
    }

    parcel.status = 'cancelled';
    await parcel.save();

    return res.status(200).json({
      success: true,
      data: parcel,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/v1/parcels/:id/status
 * Advances parcel status strictly forward:
 * booked -> in-transit -> out-for-delivery -> delivered.
 */
const updateParcelStatus = async (req, res, next) => {
  try {
    const { status: nextStatus } = req.body;

    if (!nextStatus) {
      return res.status(400).json({
        success: false,
        message: 'Target status is required.',
      });
    }

    const parcel = await Parcel.findById(req.params.id)
      .populate('originHubId', 'name city')
      .populate('customerId', 'name email');

    if (!parcel) {
      return res.status(404).json({
        success: false,
        message: 'Parcel not found.',
      });
    }

    const expectedNext = VALID_NEXT_STATUS[parcel.status];

    if (!expectedNext || nextStatus !== expectedNext) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from "${parcel.status}" to "${nextStatus}". Expected "${expectedNext || 'none (terminal state)'}".`,
      });
    }

    parcel.status = nextStatus;
    await parcel.save();

    return res.status(200).json({
      success: true,
      data: parcel,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  bookParcel,
  getMyParcels,
  getAllParcels,
  cancelParcel,
  updateParcelStatus,
};
