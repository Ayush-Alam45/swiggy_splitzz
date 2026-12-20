import mongoose from 'mongoose';

const { Schema } = mongoose;

const UserSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    role: { type: String, enum: ['student', 'rider', 'ops'], required: true },
    personaKey: { type: String },
    campus: { type: String, default: 'IIT Campus North' },
    hostelGate: { type: String, required: true },
    verifiedStudentId: { type: Boolean, default: true },
    collegeIdCode: { type: String },
    budget: { type: Number, default: 60 },
    maxBudget: { type: Number, default: 75 },
    preferredDishIds: { type: [String], default: [] },
    openToSharing: { type: Boolean, default: true },
    vegOnly: { type: Boolean, default: false },
    availableWindows: { type: [String], default: ['Now', '8:30 PM', '9:30 PM', '11:00 PM'] },
    rating: { type: Number, default: 4.8 },
    completedSplits: { type: Number, default: 0 },
    maskedPhone: { type: String },
    upiHandle: { type: String },
    avatarInitials: { type: String },
    avatarColor: { type: String },
    bio: { type: String },
  },
  { timestamps: true, versionKey: false }
);

const DishSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    restaurant: { type: String, required: true },
    cuisine: { type: String, required: true },
    price: { type: Number, required: true },
    veg: { type: Boolean, default: false },
    splitFriendly: { type: Boolean, default: true },
    rating: { type: Number, default: 4.4 },
    prepTimeMins: { type: Number, default: 22 },
    portionNote: { type: String },
    recommendedMinShare: { type: Number },
    recommendedMaxShare: { type: Number },
    tags: { type: [String], default: [] },
    artKey: { type: String, default: 'biryani' },
  },
  { timestamps: true, versionKey: false }
);

const AuditEntrySchema = new Schema(
  {
    at: { type: String, required: true },
    from: { type: String },
    to: { type: String, required: true },
    actor: { type: String, required: true },
    note: { type: String, required: true },
  },
  { _id: false }
);

const SplitRequestSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    state: { type: String, required: true, index: true },
    bookerId: { type: String, required: true },
    bookerName: { type: String, required: true },
    joinerId: { type: String, default: null },
    joinerName: { type: String, default: null },
    dishId: { type: String, required: true },
    dishName: { type: String, required: true },
    dishPrice: { type: Number, required: true },
    restaurant: { type: String, required: true },
    bookerShare: { type: Number, required: true },
    joinerShare: { type: Number, required: true },
    pickupPoint: { type: String, required: true },
    timeWindow: { type: String, required: true },
    preferences: { type: [String], default: [] },
    campus: { type: String, default: 'IIT Campus North' },
    lockKey: { type: String },
    lockExpiresAt: { type: String },
    idempotencyOrderKey: { type: String },
    rejectedJoinerIds: { type: [String], default: [] },
    maskedCallLog: { type: [Schema.Types.Mixed], default: [] },
    costBreakdown: { type: Schema.Types.Mixed, default: null },
    orderId: { type: String, default: null },
    reopenCount: { type: Number, default: 0 },
    isHistorical: { type: Boolean, default: false },
    auditLog: { type: [AuditEntrySchema], default: [] },
  },
  { timestamps: true, versionKey: false }
);

const MatchSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    requestId: { type: String, required: true, index: true },
    joinerId: { type: String, required: true },
    joinerName: { type: String, required: true },
    joinerHostelGate: { type: String },
    joinerRating: { type: Number },
    joinerCompletedSplits: { type: Number },
    collegeIdCode: { type: String },
    verifiedStudentId: { type: Boolean, default: true },
    maskedPhone: { type: String },
    avatarInitials: { type: String },
    avatarColor: { type: String },
    note: { type: String },
    score: { type: Number, required: true },
    breakdown: { type: Schema.Types.Mixed, required: true },
    status: {
      type: String,
      enum: ['SUGGESTED', 'ACCEPTED', 'REJECTED', 'EXPIRED'],
      default: 'SUGGESTED',
    },
  },
  { timestamps: true, versionKey: false }
);

const PaymentSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    requestId: { type: String, required: true, index: true },
    role: { type: String, enum: ['booker', 'joiner'], required: true },
    userId: { type: String, required: true },
    userName: { type: String, required: true },
    amount: { type: Number, required: true },
    upiApp: { type: String, default: 'GPay' },
    upiRef: { type: String },
    idempotencyKey: { type: String, required: true },
    status: {
      type: String,
      enum: ['PENDING', 'SUCCESS', 'FAILED', 'REFUNDED'],
      default: 'PENDING',
    },
    refundRef: { type: String, default: null },
    failureReason: { type: String, default: null },
    paidAt: { type: String, default: null },
    refundedAt: { type: String, default: null },
  },
  { timestamps: true, versionKey: false }
);

const OrderSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    requestId: { type: String, required: true, unique: true, index: true },
    swiggyOrderRef: { type: String, required: true },
    idempotencyKey: { type: String, required: true },
    dishId: { type: String, required: true },
    dishName: { type: String, required: true },
    restaurant: { type: String, required: true },
    campus: { type: String, default: 'IIT Campus North' },
    pickupPoint: { type: String, required: true },
    timeWindow: { type: String, required: true },
    riderName: { type: String, default: 'Ravi Kumar' },
    riderVehicle: { type: String, default: 'TVS iQube Electric • KA-01-EQ-4418' },
    riderMaskedPhone: { type: String, default: '+91 80XXXX1192' },
    deliveryStage: {
      type: String,
      enum: [
        'CONFIRMED',
        'PREPARING',
        'RIDER_ASSIGNED',
        'OUT_FOR_DELIVERY',
        'AT_PICKUP_POINT',
        'COMPLETED',
      ],
      default: 'CONFIRMED',
    },
    stageHistory: { type: [Schema.Types.Mixed], default: [] },
    totalAmount: { type: Number, required: true },
    costBreakdown: { type: Schema.Types.Mixed, required: true },
    booker: { type: Schema.Types.Mixed, required: true },
    joiner: { type: Schema.Types.Mixed, required: true },
    gracePeriodStartedAt: { type: String, default: null },
    gracePeriodEndsAt: { type: String, default: null },
    gracePeriodExpired: { type: Boolean, default: false },
    soloCollectedBy: { type: String, default: null },
    extraDeliveryCost: { type: Number, default: 0 },
    isHistorical: { type: Boolean, default: false },
    placedAt: { type: String, required: true },
    completedAt: { type: String, default: null },
    auditLog: { type: [AuditEntrySchema], default: [] },
  },
  { timestamps: true, versionKey: false }
);

const McpLogSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    requestId: { type: String, index: true },
    tool: { type: String, required: true, index: true },
    input: { type: Schema.Types.Mixed },
    output: { type: Schema.Types.Mixed },
    latencyMs: { type: Number, required: true },
    status: { type: String, enum: ['OK', 'WARN', 'ERROR'], default: 'OK' },
    timestamp: { type: String, required: true },
  },
  { timestamps: false, versionKey: false }
);

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export const DishModel = mongoose.models.Dish || mongoose.model('Dish', DishSchema);
export const SplitRequestModel =
  mongoose.models.SplitRequest || mongoose.model('SplitRequest', SplitRequestSchema);
export const MatchModel = mongoose.models.Match || mongoose.model('Match', MatchSchema);
export const PaymentModel = mongoose.models.Payment || mongoose.model('Payment', PaymentSchema);
export const OrderModel = mongoose.models.Order || mongoose.model('Order', OrderSchema);
export const McpLogModel = mongoose.models.McpLog || mongoose.model('McpLog', McpLogSchema);
