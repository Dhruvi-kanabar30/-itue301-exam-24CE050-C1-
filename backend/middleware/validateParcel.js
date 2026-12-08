const mongoose = require('mongoose');

/**
 * Validates parcel booking request payload before database operations.
 * Rejects missing fields, invalid ObjectIds, out-of-range weight, or invalid serviceType.
 */
const validateParcel = (req, res, next) => {
  const { originHubId, destinationCity, weightKg, serviceType } = req.body;
  const errors = [];

  if (!originHubId || !mongoose.Types.ObjectId.isValid(originHubId)) {
    errors.push('A valid originHubId is required.');
  }

  if (!destinationCity || typeof destinationCity !== 'string' || !destinationCity.trim()) {
    errors.push('destinationCity is required.');
  }

  const weight = Number(weightKg);
  if (weightKg === undefined || weightKg === null || Number.isNaN(weight) || weight < 0.1 || weight > 30) {
    errors.push('weightKg must be a number between 0.1 and 30.');
  }

  if (!serviceType || !['standard', 'express'].includes(serviceType)) {
    errors.push('serviceType must be either "standard" or "express".');
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Parcel validation failed.',
      errors,
    });
  }

  next();
};

module.exports = validateParcel;
