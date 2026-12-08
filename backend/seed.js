require('dotenv').config();
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const Hub = require('./models/Hub');
const Customer = require('./models/Customer');

const seedHubs = [
  {
    name: 'Ahmedabad Central Hub',
    city: 'Ahmedabad',
    pincode: '380001',
    isOperational: true,
  },
  {
    name: 'Mumbai West Hub',
    city: 'Mumbai',
    pincode: '400053',
    isOperational: true,
  },
  {
    name: 'Delhi North Hub',
    city: 'Delhi',
    pincode: '110007',
    isOperational: true,
  },
  {
    name: 'Surat Maintenance Hub',
    city: 'Surat',
    pincode: '395003',
    isOperational: false, // Required non-operational hub for testing rejection
  },
];

const seedUsers = [
  {
    name: 'SwiftParcel Agent',
    email: 'agent@swiftparcel.com',
    password: 'Password123',
    phone: '9876543210',
    role: 'agent',
  },
  {
    name: 'Demo Customer',
    email: 'customer@swiftparcel.com',
    password: 'Password123',
    phone: '9123456780',
    role: 'customer',
  },
];

const runSeed = async () => {
  try {
    await connectDB();

    // Clear and re-seed hubs
    await Hub.deleteMany({});
    const createdHubs = await Hub.insertMany(seedHubs);
    console.log(`[SEED] Inserted ${createdHubs.length} hubs (including 1 non-operational hub).`);

    // Upsert demo users if they do not exist
    for (const user of seedUsers) {
      const existing = await Customer.findOne({ email: user.email });
      if (!existing) {
        const hashedPassword = await bcrypt.hash(user.password, 10);
        await Customer.create({ ...user, password: hashedPassword });
        console.log(`[SEED] Created ${user.role}: ${user.email}`);
      } else {
        console.log(`[SEED] User already exists: ${user.email}`);
      }
    }

    console.log('[SEED] Database seeding complete.');
    await mongoose.connection.close();
    process.exit(0);
  } catch (err) {
    console.error('[SEED] Error seeding database:', err.message);
    process.exit(1);
  }
};

runSeed();
