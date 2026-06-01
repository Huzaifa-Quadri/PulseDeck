import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const checkSchema = new Schema({
  appId: { type: Schema.Types.ObjectId, ref: 'App', required: true, index: true },
  timestamp: { type: Date, default: Date.now },
  ok: { type: Boolean, required: true },
  statusCode: { type: Number, default: null },
  latencyMs: { type: Number, default: null },
  error: { type: String, default: null },
});

checkSchema.index({ appId: 1, timestamp: -1 });
// Auto-expire history after 30 days to keep the free cluster small.
checkSchema.index({ timestamp: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

export type CheckDoc = InferSchemaType<typeof checkSchema> & { _id: mongoose.Types.ObjectId };

export const Check = mongoose.model('Check', checkSchema);
