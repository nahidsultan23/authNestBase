import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { AuthProviderType, AuthStatus } from '../auth.enum';
import { IAuthProvider } from '../auth.interface';

export type UserDocument = HydratedDocument<User>;

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, lowercase: true, trim: true })
  email: string;

  @Prop({
    type: String,
    lowercase: true,
    trim: true,
    sparse: true,
    unique: true,
    default: null,
  })
  uniqueEmail: string | null; // Sparse unique index - enforced only when value is not null

  @Prop([
    {
      type: {
        type: String,
        enum: Object.values(AuthProviderType),
        required: true,
      },
      password: {
        type: String,
        sparse: true,
      },
      googleId: {
        type: String,
        sparse: true,
      },
    },
  ])
  authProviders: IAuthProvider[];

  @Prop()
  name?: string;

  @Prop()
  firstName?: string;

  @Prop()
  lastName?: string;

  @Prop({ type: Date })
  createdAt?: Date;

  @Prop({ type: Date })
  updatedAt?: Date;

  @Prop({ type: String, enum: AuthStatus, default: AuthStatus.Active })
  status: AuthStatus;
}

export const UserSchema = SchemaFactory.createForClass(User);
