import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type UserTempDocument = HydratedDocument<UserTemp>;

@Schema({ timestamps: true })
export class UserTemp {
  @Prop({ required: true, unique: true, sparse: true, trim: true })
  verificationCode: string;

  @Prop({ required: true, lowercase: true, trim: true, index: true })
  email: string;

  @Prop({ required: true })
  password: string;

  @Prop({ type: Date, default: () => new Date() })
  createdAt: Date;

  @Prop({
    type: Date,
    default: () => new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
  })
  expiresAt: Date;
}

export const UserTempSchema = SchemaFactory.createForClass(UserTemp);

// Index on createdAt for sorting and cleanup operations
UserTempSchema.index({ createdAt: 1 });

// TTL index for automatic deletion of entire document after expiration
UserTempSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
