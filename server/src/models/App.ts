import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const appSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    // Optional health route; defaults applied by the checker if empty.
    healthPath: { type: String, default: '/health', trim: true },
    // Check interval in minutes (1-30).
    interval: { type: Number, default: 5, min: 1, max: 30 },
    paused: { type: Boolean, default: false },
    // Per-app override; falls back to global ALERT_EMAIL.
    alertEmail: { type: String, default: '', trim: true },

    status: {
      type: String,
      enum: ['up', 'down', 'unknown'],
      default: 'unknown',
    },
    lastCheckedAt: { type: Date, default: null },
    lastStatusCode: { type: Number, default: null },
    lastLatencyMs: { type: Number, default: null },
    lastError: { type: String, default: null },

    // Rolling uptime over recorded checks (0-100).
    uptimePct: { type: Number, default: 100 },
    totalChecks: { type: Number, default: 0 },
    upChecks: { type: Number, default: 0 },
    consecutiveFailures: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export type AppDoc = InferSchemaType<typeof appSchema> & { _id: mongoose.Types.ObjectId };

export const App = mongoose.model('App', appSchema);
