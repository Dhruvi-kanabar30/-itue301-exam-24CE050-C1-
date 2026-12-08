const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_key';

const app = require('../server');
const cache = require('../config/cache');
const Customer = require('../models/Customer');
const Hub = require('../models/Hub');
const Parcel = require('../models/Parcel');

// In-memory mock stores so tests run deterministically even without a live MongoDB server
const mockIds = {
  customerId: new mongoose.Types.ObjectId().toString(),
  agentId: new mongoose.Types.ObjectId().toString(),
  operationalHubId: new mongoose.Types.ObjectId().toString(),
  nonOperationalHubId: new mongoose.Types.ObjectId().toString(),
  parcelId: new mongoose.Types.ObjectId().toString(),
};

describe('SwiftParcel REST API Verification', () => {
  let customerToken = '';
  let agentToken = '';
  const createdParcels = [];
  let savedHubs = [
    {
      _id: mockIds.operationalHubId,
      name: 'Ahmedabad Central Hub',
      city: 'Ahmedabad',
      pincode: '380001',
      isOperational: true,
    },
    {
      _id: mockIds.nonOperationalHubId,
      name: 'Surat Maintenance Hub',
      city: 'Surat',
      pincode: '395003',
      isOperational: false,
    },
  ];

  before(async () => {
    const hashedPassword = await bcrypt.hash('Password123', 10);

    const mockUsers = [
      {
        _id: mockIds.customerId,
        name: 'Demo Customer',
        email: 'customer@swiftparcel.com',
        password: hashedPassword,
        phone: '9123456780',
        role: 'customer',
      },
      {
        _id: mockIds.agentId,
        name: 'SwiftParcel Agent',
        email: 'agent@swiftparcel.com',
        password: hashedPassword,
        phone: '9876543210',
        role: 'agent',
      },
    ];

    // Stub Customer methods
    Customer.create = async (doc) => {
      const created = {
        _id: new mongoose.Types.ObjectId().toString(),
        ...doc,
      };
      mockUsers.push(created);
      return created;
    };

    Customer.findOne = (query) => ({
      select: async () => mockUsers.find((u) => u.email === query.email) || null,
    });

    Customer.findById = async (id) => mockUsers.find((u) => u._id === id) || null;

    // Stub Hub methods
    Hub.find = () => ({
      sort: () => ({
        lean: async () => savedHubs,
      }),
    });

    Hub.findById = async (id) => savedHubs.find((h) => h._id === id) || null;

    Hub.findByIdAndUpdate = async (id, updates) => {
      const idx = savedHubs.findIndex((h) => h._id === id);
      if (idx === -1) return null;
      savedHubs[idx] = { ...savedHubs[idx], ...updates };
      return savedHubs[idx];
    };

    // Stub Parcel methods
    Parcel.create = async (doc) => {
      const parcel = {
        _id: mockIds.parcelId,
        ...doc,
        createdAt: new Date(),
        updatedAt: new Date(),
        save: async function () {
          return this;
        },
      };
      createdParcels.push(parcel);
      return parcel;
    };

    Parcel.findById = (id) => {
      const parcel = createdParcels.find((p) => p._id === id) || null;
      const result = parcel
        ? {
            ...parcel,
            originHubId: savedHubs.find((h) => h._id === parcel.originHubId) || parcel.originHubId,
            save: async function () {
              const idx = createdParcels.findIndex((p) => p._id === this._id);
              if (idx !== -1) createdParcels[idx] = { ...createdParcels[idx], status: this.status };
              return this;
            },
          }
        : null;

      return {
        populate: () => ({
          populate: async () => result,
          then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
        }),
      };
    };

    Parcel.find = (filter = {}) => {
      const list = filter.customerId
        ? createdParcels.filter((p) => p.customerId === filter.customerId)
        : createdParcels;
      return {
        sort: () => ({
          populate: async () =>
            list.map((p) => ({
              ...p,
              originHubId: savedHubs.find((h) => h._id === p.originHubId),
            })),
        }),
      };
    };
  });

  after(() => {
    cache.flushAll();
  });

  it('POST /api/v1/auth/register forces role=customer and omits password', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Test User',
      email: 'testuser@example.com',
      password: 'Password123',
      phone: '9999999999',
      role: 'agent', // Should be ignored
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.customer.role, 'customer');
    assert.equal(res.body.customer.password, undefined);
    assert.ok(res.body.token);
  });

  it('POST /api/v1/auth/login returns JWT for customer and agent', async () => {
    const custRes = await request(app).post('/api/v1/auth/login').send({
      email: 'customer@swiftparcel.com',
      password: 'Password123',
    });
    assert.equal(custRes.status, 200);
    assert.equal(custRes.body.customer.role, 'customer');
    customerToken = custRes.body.token;

    const agentRes = await request(app).post('/api/v1/auth/login').send({
      email: 'agent@swiftparcel.com',
      password: 'Password123',
    });
    assert.equal(agentRes.status, 200);
    assert.equal(agentRes.body.customer.role, 'agent');
    agentToken = agentRes.body.token;
  });

  it('GET /api/v1/hubs sets X-Cache: MISS then HIT, and PATCH /api/v1/hubs/:id invalidates cache', async () => {
    cache.flushAll();

    const first = await request(app).get('/api/v1/hubs');
    assert.equal(first.status, 200);
    assert.equal(first.headers['x-cache'], 'MISS');

    const second = await request(app).get('/api/v1/hubs');
    assert.equal(second.status, 200);
    assert.equal(second.headers['x-cache'], 'HIT');

    // Customer cannot update hub
    const forbidden = await request(app)
      .patch(`/api/v1/hubs/${mockIds.nonOperationalHubId}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ isOperational: false });
    assert.equal(forbidden.status, 403);

    // Agent updates hub -> invalidates cache
    const updated = await request(app)
      .patch(`/api/v1/hubs/${mockIds.nonOperationalHubId}`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ isOperational: false });
    assert.equal(updated.status, 200);

    const afterInvalidation = await request(app).get('/api/v1/hubs');
    assert.equal(afterInvalidation.status, 200);
    assert.equal(afterInvalidation.headers['x-cache'], 'MISS');
  });

  it('POST /api/v1/parcels rejects unauthenticated, invalid weight, and non-operational hub', async () => {
    const unauth = await request(app).post('/api/v1/parcels').send({});
    assert.equal(unauth.status, 401);

    const badWeight = await request(app)
      .post('/api/v1/parcels')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        originHubId: mockIds.operationalHubId,
        destinationCity: 'Pune',
        weightKg: 45,
        serviceType: 'standard',
      });
    assert.equal(badWeight.status, 400);

    const closedHub = await request(app)
      .post('/api/v1/parcels')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        originHubId: mockIds.nonOperationalHubId,
        destinationCity: 'Pune',
        weightKg: 2,
        serviceType: 'standard',
      });
    assert.equal(closedHub.status, 400);
  });

  it('POST /api/v1/parcels calculates charge server-side, emits async event, and responds immediately', async () => {
    const start = Date.now();
    const res = await request(app)
      .post('/api/v1/parcels')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        originHubId: mockIds.operationalHubId,
        destinationCity: 'Bengaluru',
        weightKg: 2.5,
        serviceType: 'express',
        charge: 1, // Should be ignored! Server: (50 + 20*2.5) * 1.5 = 150
      });
    const elapsed = Date.now() - start;

    assert.equal(res.status, 201);
    assert.equal(res.body.data.charge, 150);
    assert.equal(res.body.data.status, 'booked');
    assert.ok(res.body.data.trackingId.startsWith('SP-'));
    // Must not wait for 2000ms notification listener
    assert.ok(elapsed < 1000, `Expected fast response, took ${elapsed}ms`);
  });

  it('GET /api/v1/parcels/my returns customer parcels', async () => {
    const res = await request(app)
      .get('/api/v1/parcels/my')
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.length, 1);
  });

  it('PATCH /api/v1/parcels/:id/status enforces forward-only transitions and rejects skipping/backward', async () => {
    // Customer cannot update status
    const custTry = await request(app)
      .patch(`/api/v1/parcels/${mockIds.parcelId}/status`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ status: 'in-transit' });
    assert.equal(custTry.status, 403);

    // Agent cannot skip from booked -> delivered
    const skipTry = await request(app)
      .patch(`/api/v1/parcels/${mockIds.parcelId}/status`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ status: 'delivered' });
    assert.equal(skipTry.status, 400);

    // Valid forward transition booked -> in-transit
    const valid = await request(app)
      .patch(`/api/v1/parcels/${mockIds.parcelId}/status`)
      .set('Authorization', `Bearer ${agentToken}`)
      .send({ status: 'in-transit' });
    assert.equal(valid.status, 200);
    assert.equal(valid.body.data.status, 'in-transit');

    // Customer cannot cancel parcel once in-transit
    const cancelFail = await request(app)
      .patch(`/api/v1/parcels/${mockIds.parcelId}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(cancelFail.status, 400);
  });

  it('Returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/v1/unknown-route');
    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
  });
});
