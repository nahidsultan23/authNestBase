import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type UserPasswordResetTempDocument =
  HydratedDocument<UserPasswordResetTemp>;

@Schema({ timestamps: true })
export class UserPasswordResetTemp {
  @Prop({ required: true, unique: true, sparse: true, trim: true })
  verificationCode: string;

  @Prop({ required: true, lowercase: true, trim: true, index: true })
  email: string;

  @Prop({ type: Date, default: () => new Date() })
  createdAt: Date;

  @Prop({
    type: Date,
    default: () => new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
  })
  expiresAt: Date;
}

export const UserPasswordResetTempSchema = SchemaFactory.createForClass(
  UserPasswordResetTemp,
);

// Index on createdAt for sorting and cleanup operations
UserPasswordResetTempSchema.index({ createdAt: 1 });

// TTL index for automatic deletion of entire document after expiration
UserPasswordResetTempSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
