const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const Customer = require('../models/Customer');

/**
 * Generates a signed JWT containing user id and role, valid for 1 hour.
 * @param {object} customer - Mongoose Customer document
 * @returns {string} Signed JWT
 */
const signToken = (customer) => {
  return jwt.sign(
    { id: customer._id, role: customer.role },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );
};

/**
 * POST /api/v1/auth/register
 * Registers a new user. Always assigns role "customer", ignoring any role sent by client.
 */
const register = async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body;

    if (!name || !email || !password || !phone) {
      return res.status(400).json({
        success: false,
        message: 'name, email, password, and phone are required.',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters.',
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Explicitly force role to 'customer' regardless of req.body.role
    const customer = await Customer.create({
      name,
      email,
      password: hashedPassword,
      phone,
      role: 'customer',
    });

    const token = signToken(customer);

    return res.status(201).json({
      success: true,
      token,
      customer: {
        id: customer._id,
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        role: customer.role,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/v1/auth/login
 * Authenticates a customer/agent/admin by email and password.
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    // Explicitly select password since schema sets select: false
    const customer = await Customer.findOne({ email: email.toLowerCase().trim() }).select('+password');

    if (!customer) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const isMatch = await bcrypt.compare(password, customer.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const token = signToken(customer);

    return res.status(200).json({
      success: true,
      token,
      customer: {
        id: customer._id,
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        role: customer.role,
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { register, login };
