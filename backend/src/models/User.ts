import mongoose, { Model } from 'mongoose';
import bcrypt from 'bcryptjs';

export interface IUser {
  username: string;
  email: string;
  password: string;
  role: UserRole;
  twoFactorSecret?: string | null;
  twoFactorEnabled: boolean;
  lastLogin?: Date | null;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
  // Email-based 2FA support
  twoFactorMethod?: 'totp' | 'email' | null;
  twoFactorEmailSetupToken?: string | null;
  twoFactorEmailSetupExpires?: Date | null;
  twoFactorEmailLoginToken?: string | null;
  twoFactorEmailLoginExpires?: Date | null;
}

export interface IUserMethods {
  comparePassword(candidatePassword: string): Promise<boolean>;
}

export type UserModel = Model<IUser, {}, IUserMethods>;

export enum UserRole {
  ADMIN = 'admin',
  TECHNICIAN = 'technician',
  STAFF = 'staff',
  MANAGER = 'manager'
}

const userSchema = new mongoose.Schema<IUser, UserModel, IUserMethods>({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    lowercase: true
  },
  password: {
    type: String,
    required: true
  },
  role: {
    type: String,
    enum: Object.values(UserRole),
    required: true
  },
  twoFactorSecret: {
    type: String,
    default: null
  },
  twoFactorEnabled: {
    type: Boolean,
    default: false
  },
  lastLogin: {
    type: Date,
    default: null
  },
  isActive: {
    type: Boolean,
    default: true
  },
  // Email-based 2FA fields
  twoFactorMethod: {
    type: String,
    enum: ['totp', 'email', null],
    default: null
  },
  twoFactorEmailSetupToken: {
    type: String,
    default: null
  },
  twoFactorEmailSetupExpires: {
    type: Date,
    default: null
  },
  twoFactorEmailLoginToken: {
    type: String,
    default: null
  },
  twoFactorEmailLoginExpires: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error as Error);
  }
});

// Method to compare password
userSchema.methods.comparePassword = async function(candidatePassword: string): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.password);
};

const User = mongoose.model<IUser, UserModel>('User', userSchema);

export default User;