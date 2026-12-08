const express = require('express');
const {
  bookParcel,
  getMyParcels,
  getAllParcels,
  cancelParcel,
  updateParcelStatus,
} = require('../controllers/parcelController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateParcel = require('../middleware/validateParcel');

const router = express.Router();

// All parcel routes require authentication
router.use(authGuard);

router.post('/', validateParcel, bookParcel);
router.get('/my', getMyParcels);
router.get('/', authorize('agent', 'admin'), getAllParcels);
router.patch('/:id/cancel', cancelParcel);
router.patch('/:id/status', authorize('agent', 'admin'), updateParcelStatus);

module.exports = router;
