import mongoose from 'mongoose';
import { config } from './config.js';

let connected = false;

export async function connectDb(): Promise<void> {
  if (connected) return;
  if (!config.mongoUri) {
    throw new Error('MONGODB_URI is not set. Add it to server/.env');
  }
  mongoose.set('strictQuery', true);
  await mongoose.connect(config.mongoUri);
  connected = true;
  console.log('[db] connected to MongoDB');
}
