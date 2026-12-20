import { isMongoConnected } from '../config/db.js';
import {
  UserModel,
  DishModel,
  SplitRequestModel,
  MatchModel,
  PaymentModel,
  OrderModel,
  McpLogModel,
} from '../models/index.js';
import { SEED_USERS, SEED_DISHES, buildHistoricalData } from '../data/seedData.js';

const mem = {
  users: new Map(),
  dishes: new Map(),
  requests: new Map(),
  matches: new Map(),
  payments: new Map(),
  orders: new Map(),
  mcpLogs: [],
};

function clone(val) {
  return val === null || val === undefined ? val : JSON.parse(JSON.stringify(val));
}

function stripMongoMeta(doc) {
  if (!doc) return null;
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  delete obj._id;
  delete obj.__v;
  return obj;
}

export async function seedStore({ forceReset = false } = {}) {
  const { requests, orders, mcpLogs } = buildHistoricalData();

  if (isMongoConnected()) {
    if (forceReset) {
      await Promise.all([
        UserModel.deleteMany({}),
        DishModel.deleteMany({}),
        SplitRequestModel.deleteMany({}),
        MatchModel.deleteMany({}),
        PaymentModel.deleteMany({}),
        OrderModel.deleteMany({}),
        McpLogModel.deleteMany({}),
      ]);
    }

    const userCount = await UserModel.countDocuments();
    if (userCount === 0 || forceReset) {
      await UserModel.insertMany(SEED_USERS);
    }
    const dishCount = await DishModel.countDocuments();
    if (dishCount === 0 || forceReset) {
      await DishModel.insertMany(SEED_DISHES);
    }
    const reqCount = await SplitRequestModel.countDocuments();
    if (reqCount === 0 || forceReset) {
      await SplitRequestModel.insertMany(requests);
      await OrderModel.insertMany(orders);
      await McpLogModel.insertMany(mcpLogs);
    }
  } else {
    if (forceReset || mem.users.size === 0) {
      mem.users.clear();
      mem.dishes.clear();
      mem.requests.clear();
      mem.matches.clear();
      mem.payments.clear();
      mem.orders.clear();
      mem.mcpLogs = [];

      SEED_USERS.forEach((u) => mem.users.set(u.id, clone(u)));
      SEED_DISHES.forEach((d) => mem.dishes.set(d.id, clone(d)));
      requests.forEach((r) => mem.requests.set(r.id, clone(r)));
      orders.forEach((o) => mem.orders.set(o.id, clone(o)));
      mem.mcpLogs = clone(mcpLogs).reverse();
    }
  }
}

export const store = {
  async listUsers() {
    if (isMongoConnected()) {
      const docs = await UserModel.find({}).lean();
      return docs.map(stripMongoMeta);
    }
    return [...mem.users.values()].map(clone);
  },

  async getUser(id) {
    if (isMongoConnected()) {
      const doc = await UserModel.findOne({ id }).lean();
      return stripMongoMeta(doc);
    }
    return clone(mem.users.get(id) || null);
  },

  async listDishes() {
    if (isMongoConnected()) {
      const docs = await DishModel.find({}).lean();
      return docs.map(stripMongoMeta);
    }
    return [...mem.dishes.values()].map(clone);
  },

  async getDish(id) {
    if (isMongoConnected()) {
      const doc = await DishModel.findOne({ id }).lean();
      return stripMongoMeta(doc);
    }
    return clone(mem.dishes.get(id) || null);
  },

  async createRequest(reqObj) {
    if (isMongoConnected()) {
      const doc = await SplitRequestModel.create(reqObj);
      return stripMongoMeta(doc);
    }
    mem.requests.set(reqObj.id, clone(reqObj));
    return clone(reqObj);
  },

  async getRequest(id) {
    if (isMongoConnected()) {
      const doc = await SplitRequestModel.findOne({ id }).lean();
      return stripMongoMeta(doc);
    }
    return clone(mem.requests.get(id) || null);
  },

  async listRequests() {
    if (isMongoConnected()) {
      const docs = await SplitRequestModel.find({}).sort({ createdAt: -1 }).lean();
      return docs.map(stripMongoMeta);
    }
    return [...mem.requests.values()].reverse().map(clone);
  },

  async updateRequest(id, updates) {
    if (isMongoConnected()) {
      const doc = await SplitRequestModel.findOneAndUpdate(
        { id },
        { $set: updates },
        { new: true, lean: true }
      );
      return stripMongoMeta(doc);
    }
    const existing = mem.requests.get(id);
    if (!existing) return null;
    const merged = { ...existing, ...clone(updates) };
    mem.requests.set(id, merged);
    return clone(merged);
  },

  async saveMatchesForRequest(requestId, matchList) {
    if (isMongoConnected()) {
      await MatchModel.deleteMany({ requestId });
      if (matchList.length > 0) {
        await MatchModel.insertMany(matchList);
      }
      return matchList;
    }
    for (const [key, val] of mem.matches.entries()) {
      if (val.requestId === requestId) mem.matches.delete(key);
    }
    matchList.forEach((m) => mem.matches.set(m.id, clone(m)));
    return clone(matchList);
  },

  async listMatches(requestId) {
    if (isMongoConnected()) {
      const docs = await MatchModel.find({ requestId }).sort({ score: -1 }).lean();
      return docs.map(stripMongoMeta);
    }
    return [...mem.matches.values()]
      .filter((m) => m.requestId === requestId)
      .sort((a, b) => b.score - a.score)
      .map(clone);
  },

  async updateMatch(id, updates) {
    if (isMongoConnected()) {
      const doc = await MatchModel.findOneAndUpdate(
        { id },
        { $set: updates },
        { new: true, lean: true }
      );
      return stripMongoMeta(doc);
    }
    const existing = mem.matches.get(id);
    if (!existing) return null;
    const merged = { ...existing, ...clone(updates) };
    mem.matches.set(id, merged);
    return clone(merged);
  },

  async upsertPayment(paymentObj) {
    if (isMongoConnected()) {
      const doc = await PaymentModel.findOneAndUpdate(
        { id: paymentObj.id },
        { $set: paymentObj },
        { upsert: true, new: true, lean: true }
      );
      return stripMongoMeta(doc);
    }
    mem.payments.set(paymentObj.id, clone(paymentObj));
    return clone(paymentObj);
  },

  async listPayments(requestId) {
    if (isMongoConnected()) {
      const docs = await PaymentModel.find({ requestId }).lean();
      return docs.map(stripMongoMeta);
    }
    return [...mem.payments.values()]
      .filter((p) => p.requestId === requestId)
      .map(clone);
  },

  async createOrder(orderObj) {
    if (isMongoConnected()) {
      const existing = await OrderModel.findOne({ requestId: orderObj.requestId }).lean();
      if (existing) return stripMongoMeta(existing);
      const doc = await OrderModel.create(orderObj);
      return stripMongoMeta(doc);
    }
    for (const val of mem.orders.values()) {
      if (val.requestId === orderObj.requestId) return clone(val);
    }
    mem.orders.set(orderObj.id, clone(orderObj));
    return clone(orderObj);
  },

  async getOrder(id) {
    if (isMongoConnected()) {
      const doc = await OrderModel.findOne({ id }).lean();
      return stripMongoMeta(doc);
    }
    return clone(mem.orders.get(id) || null);
  },

  async getOrderByRequest(requestId) {
    if (isMongoConnected()) {
      const doc = await OrderModel.findOne({ requestId }).lean();
      return stripMongoMeta(doc);
    }
    for (const val of mem.orders.values()) {
      if (val.requestId === requestId) return clone(val);
    }
    return null;
  },

  async listOrders() {
    if (isMongoConnected()) {
      const docs = await OrderModel.find({}).sort({ placedAt: -1 }).lean();
      return docs.map(stripMongoMeta);
    }
    return [...mem.orders.values()]
      .sort((a, b) => new Date(b.placedAt) - new Date(a.placedAt))
      .map(clone);
  },

  async updateOrder(id, updates) {
    if (isMongoConnected()) {
      const doc = await OrderModel.findOneAndUpdate(
        { id },
        { $set: updates },
        { new: true, lean: true }
      );
      return stripMongoMeta(doc);
    }
    const existing = mem.orders.get(id);
    if (!existing) return null;
    const merged = { ...existing, ...clone(updates) };
    mem.orders.set(id, merged);
    return clone(merged);
  },

  async appendMcpLog(entry) {
    if (isMongoConnected()) {
      try {
        await McpLogModel.create(entry);
      } catch {
        // ignore duplicate IDs on rapid replay
      }
      return entry;
    }
    mem.mcpLogs.unshift(clone(entry));
    if (mem.mcpLogs.length > 150) mem.mcpLogs.length = 150;
    return entry;
  },

  async listMcpLogs({ requestId = null, limit = 80 } = {}) {
    if (isMongoConnected()) {
      const query = requestId ? { requestId } : {};
      const docs = await McpLogModel.find(query)
        .sort({ timestamp: -1 })
        .limit(limit)
        .lean();
      return docs.map(stripMongoMeta);
    }
    const filtered = requestId
      ? mem.mcpLogs.filter((l) => l.requestId === requestId)
      : mem.mcpLogs;
    return filtered.slice(0, limit).map(clone);
  },
};
