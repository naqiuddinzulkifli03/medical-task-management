import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { getErrorMessage } from '../utils/errors';
import speakeasy from 'speakeasy';
import QRCode from 'qrcode';
import User, { UserRole } from '../models/User';
import AuditLog, { ActionType } from '../models/AuditLog';
import { OAuth2Client } from 'google-auth-library';
import crypto from 'crypto';
import { sendEmail, getAppBaseUrl } from '../utils/mailer';

// Generate JWT token
const generateToken = (userId: string) => {
  // Align with auth middleware defaults to ensure verification succeeds
  const secret = (process.env.JWT_SECRET || 'your-secret-key') as jwt.Secret;
  const expiresInEnv = process.env.JWT_EXPIRES_IN;
  const expiresInSeconds = expiresInEnv ? (Number(expiresInEnv) || 24 * 60 * 60) : 24 * 60 * 60;
  const options: jwt.SignOptions = { expiresIn: expiresInSeconds };
  return jwt.sign({ userId }, secret, options);
};

// Register new user
export const register = async (req: Request, res: Response) => {
  try {
    const { username, email, password, role = UserRole.STAFF } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [{ email }, { username }]
    });

    if (existingUser) {
      return res.status(400).json({
        message: 'User with this email or username already exists'
      });
    }

    // Create new user
    const user = new User({
      username,
      email,
      password,
      role
    });

    await user.save();

    // Generate token
    const token = generateToken(user._id.toString());

    // Log the action
    await AuditLog.create({
      user: user._id,
      action: ActionType.CREATE,
      entityType: 'User',
      entityId: user._id,
      description: `User registered: ${username}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success'
    });

    // Remove password from response
    const { password: _pw, twoFactorSecret: _2fa, ...userResponse } = user.toObject();

    res.status(201).json({
      message: 'User registered successfully',
      user: userResponse,
      token
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Error registering user', error: getErrorMessage(error) });
  }
};

// Login user
export const login = async (req: Request, res: Response) => {
  try {
    const { email, password, twoFactorToken } = req.body;

    // Normalize email to lowercase to match stored value
    const normalizedEmail = typeof email === 'string' ? email.toLowerCase() : '';

    // Find user by email
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      await AuditLog.create({
        action: ActionType.FAILED_LOGIN,
        entityType: 'Authentication',
        description: `Failed login attempt for email: ${email}`,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent') || '',
        status: 'failure'
      });
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Check password
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      await AuditLog.create({
        user: user._id,
        action: ActionType.FAILED_LOGIN,
        entityType: 'Authentication',
        description: `Failed login attempt - invalid password`,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent') || '',
        status: 'failure'
      });
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Check if user is active
    if (!user.isActive) {
      return res.status(401).json({ message: 'Account is deactivated' });
    }

    // Check 2FA if enabled
    if (user.twoFactorEnabled) {
      // Email-based 2FA flow
      if (user.twoFactorMethod === 'email') {
        if (!twoFactorToken) {
          const rawToken = crypto.randomBytes(32).toString('hex');
          const hashed = crypto.createHash('sha256').update(rawToken).digest('hex');
          user.twoFactorEmailLoginToken = hashed;
          user.twoFactorEmailLoginExpires = new Date(Date.now() + 15 * 60 * 1000);
          await user.save();

          const link = `${getAppBaseUrl()}/verify-2fa-email-login?token=${rawToken}`;
          await sendEmail(user.email, 'Verify your login', `
            <p>We received a login attempt for your account.</p>
            <p>Click the link below to verify your login:</p>
            <p><a href="${link}">${link}</a></p>
            <p>This link expires in 15 minutes. If you didn't initiate this, you can ignore this email.</p>
          `);

          return res.status(200).json({ message: 'Two-factor authentication required', requiresTwoFactor: true, method: 'email' });
        } else {
          // Optional support: if client posts token directly (not via link), verify it
          if (!user.twoFactorEmailLoginToken || !user.twoFactorEmailLoginExpires || user.twoFactorEmailLoginExpires < new Date()) {
            return res.status(401).json({ message: 'Invalid or expired email verification token' });
          }
          const hashedBody = crypto.createHash('sha256').update(twoFactorToken).digest('hex');
          if (hashedBody !== user.twoFactorEmailLoginToken) {
            return res.status(401).json({ message: 'Invalid email verification token' });
          }
          // Clear token and continue
          user.twoFactorEmailLoginToken = null;
          user.twoFactorEmailLoginExpires = null;
        }
      } else {
        // TOTP 2FA flow
        if (!twoFactorToken) {
          return res.status(200).json({
            message: 'Two-factor authentication required',
            requiresTwoFactor: true
          });
        }

        const verified = speakeasy.totp.verify({
          secret: user.twoFactorSecret!,
          encoding: 'base32',
          token: twoFactorToken,
          window: 2
        });

        if (!verified) {
          await AuditLog.create({
            user: user._id,
            action: ActionType.FAILED_LOGIN,
            entityType: 'Authentication',
            description: `Failed login attempt - invalid 2FA token`,
            ipAddress: req.ip,
            userAgent: req.get('User-Agent') || '',
            status: 'failure'
          });
          return res.status(401).json({ message: 'Invalid two-factor authentication token' });
        }
      }
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    // Generate token
    const token = generateToken(user._id.toString());

    // Log successful login
    await AuditLog.create({
      user: user._id,
      action: ActionType.USER_LOGIN,
      entityType: 'Authentication',
      description: `User logged in successfully`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success'
    });

    const { password: _p3, twoFactorSecret: _t3, ...userResponse } = user.toObject();

    res.json({
      message: 'Login successful',
      user: userResponse,
      token
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Error during login', error: getErrorMessage(error) });
  }
};

// Google OAuth Login
export const googleLogin = async (req: Request, res: Response) => {
  try {
    const { idToken, twoFactorToken } = req.body as { idToken?: string; twoFactorToken?: string };

    if (!idToken) {
      return res.status(400).json({ message: 'Missing Google ID token' });
    }

    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      return res.status(500).json({ message: 'Google client ID not configured' });
    }

    const client = new OAuth2Client(clientId);
    const ticket = await client.verifyIdToken({ idToken, audience: clientId });
    const payload = ticket.getPayload();

    if (!payload || !payload.email) {
      await AuditLog.create({
        action: ActionType.FAILED_LOGIN,
        entityType: 'Authentication',
        description: 'Google login failed: invalid token payload',
        ipAddress: req.ip,
        userAgent: req.get('User-Agent') || '',
        status: 'failure'
      });
      return res.status(401).json({ message: 'Invalid Google token' });
    }

    const email = payload.email.toLowerCase();
    const emailVerified = payload.email_verified;
    if (emailVerified === false) {
      return res.status(401).json({ message: 'Google account email not verified' });
    }

    // Optional domain restriction
    const allowedDomains = (process.env.GOOGLE_ALLOWED_DOMAINS || '')
      .split(',')
      .map(d => d.trim().toLowerCase())
      .filter(Boolean);
    if (allowedDomains.length > 0) {
      const domain = email.split('@')[1];
      if (!allowedDomains.includes(domain)) {
        return res.status(403).json({ message: 'Email domain not allowed' });
      }
    }

    let user = await User.findOne({ email });
    if (!user) {
      // Derive a base username from Google profile name or email local part
      const emailLocalPart = email.split('@')[0];
      const baseUsername = (payload.name || emailLocalPart).trim();

      // Ensure the username is unique; if taken, try alternatives/suffixes
      const ensureUniqueUsername = async (base: string): Promise<string> => {
        let candidate = base;
        // If base is taken, try the email local part
        const existsBase = await User.findOne({ username: candidate });
        if (existsBase) {
          if (emailLocalPart && emailLocalPart !== candidate) {
            candidate = emailLocalPart;
          }
        }
        // If still taken, append short random suffix until unique
        let attempts = 0;
        while (await User.findOne({ username: candidate })) {
          attempts++;
          const suffix = crypto.randomBytes(2).toString('hex');
          candidate = `${base}-${suffix}`;
          if (attempts > 5) {
            // Fallback to timestamp if too many collisions (extremely unlikely)
            candidate = `${base}-${Date.now()}`;
            break;
          }
        }
        return candidate;
      };

      const uniqueUsername = await ensureUniqueUsername(baseUsername);
      const randomPassword = crypto.randomBytes(32).toString('hex');
      user = new User({
        username: uniqueUsername,
        email,
        password: randomPassword,
        role: UserRole.STAFF,
        isActive: true
      });

      try {
        await user.save();
      } catch (e: any) {
        // Handle rare race condition: retry with a different suffix on duplicate key error
        if (e && e.code === 11000 && e.message && e.message.includes('username')) {
          const retryUsername = `${baseUsername}-${crypto.randomBytes(3).toString('hex')}`;
          user.username = retryUsername;
          await user.save();
        } else {
          throw e;
        }
      }

      await AuditLog.create({
        user: user._id,
        action: ActionType.CREATE,
        entityType: 'User',
        entityId: user._id,
        description: `User created via Google login: ${user.username}`,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent') || '',
        status: 'success'
      });
    }

    if (!user.isActive) {
      return res.status(401).json({ message: 'Account is deactivated' });
    }

    // Handle 2FA if enabled
    if (user.twoFactorEnabled) {
      if (!twoFactorToken) {
        return res.status(200).json({ message: 'Two-factor authentication required', requiresTwoFactor: true });
      }
      const verified = speakeasy.totp.verify({
        secret: user.twoFactorSecret!,
        encoding: 'base32',
        token: twoFactorToken,
        window: 2
      });
      if (!verified) {
        await AuditLog.create({
          user: user._id,
          action: ActionType.FAILED_LOGIN,
          entityType: 'Authentication',
          description: 'Google login failed: invalid 2FA token',
          ipAddress: req.ip,
          userAgent: req.get('User-Agent') || '',
          status: 'failure'
        });
        return res.status(401).json({ message: 'Invalid two-factor authentication token' });
      }
    }

    user.lastLogin = new Date();
    await user.save();

    const token = generateToken(user._id.toString());

    await AuditLog.create({
      user: user._id,
      action: ActionType.USER_LOGIN,
      entityType: 'Authentication',
      description: 'User logged in via Google',
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success'
    });

    const { password: _pw, twoFactorSecret: _t2, ...userResponse } = user.toObject();
    return res.json({ message: 'Login successful', user: userResponse, token });
  } catch (error) {
    console.error('Google login error:', error);
    return res.status(500).json({ message: 'Error during Google login', error: getErrorMessage(error) });
  }
};

// Logout user
export const logout = async (req: Request, res: Response) => {
  try {
    // Log the logout action
    await AuditLog.create({
      user: req.user.id,
      action: ActionType.USER_LOGOUT,
      entityType: 'Authentication',
      description: `User logged out`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success'
    });

    res.json({ message: 'Logout successful' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ message: 'Error during logout', error: getErrorMessage(error) });
  }
};

// Setup 2FA
export const setup2FA = async (req: Request, res: Response) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Generate secret
    const secret = speakeasy.generateSecret({
      name: `Medical Task Management (${user.email})`,
      issuer: 'Medical Task Management'
    });

    // Save secret to user (but don't enable 2FA yet)
    user.twoFactorSecret = secret.base32;
    await user.save();

    // Generate QR code
    const qrCodeUrl = await QRCode.toDataURL(secret.otpauth_url!);

    res.json({
      secret: secret.base32,
      qrCode: qrCodeUrl,
      manualEntryKey: secret.base32
    });
  } catch (error) {
    console.error('2FA setup error:', error);
    res.status(500).json({ message: 'Error setting up 2FA', error: getErrorMessage(error) });
  }
};

// Verify and enable 2FA
export const verify2FA = async (req: Request, res: Response) => {
  try {
    const { token } = req.body;
    const user = await User.findById(req.user.id);

    if (!user || !user.twoFactorSecret) {
      return res.status(400).json({ message: 'Two-factor authentication not set up' });
    }

    const verified = speakeasy.totp.verify({
      secret: user.twoFactorSecret,
      encoding: 'base32',
      token,
      window: 2
    });

    if (!verified) {
      return res.status(400).json({ message: 'Invalid token' });
    }

    // Enable 2FA
    user.twoFactorEnabled = true;
    await user.save();

    // Log the action
    await AuditLog.create({
      user: user._id,
      action: ActionType.UPDATE,
      entityType: 'User',
      entityId: user._id,
      description: `Two-factor authentication enabled`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success'
    });

    res.json({ message: 'Two-factor authentication enabled successfully' });
  } catch (error) {
    console.error('2FA verification error:', error);
    res.status(500).json({ message: 'Error verifying 2FA', error: getErrorMessage(error) });
  }
};

// Email-based 2FA: send setup verification link
export const setupEmail2FA = async (req: Request, res: Response) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const hashed = crypto.createHash('sha256').update(rawToken).digest('hex');
    user.twoFactorEmailSetupToken = hashed;
    user.twoFactorEmailSetupExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();

    const link = `${getAppBaseUrl()}/verify-2fa-email-setup?token=${rawToken}`;
    await sendEmail(user.email, 'Enable Two-Factor Authentication', `
      <p>To enable two-factor authentication via email, click the link below:</p>
      <p><a href="${link}">${link}</a></p>
      <p>This link expires in 30 minutes.</p>
    `);

    res.json({ message: 'Verification link sent to your email' });
  } catch (error) {
    console.error('Email 2FA setup error:', error);
    res.status(500).json({ message: 'Error initiating email 2FA setup', error: getErrorMessage(error) });
  }
};

// Email-based 2FA: verify setup link and enable 2FA
export const verifyEmail2FASetup = async (req: Request, res: Response) => {
  try {
    const { token } = (req.query as any) || {};
    if (!token || typeof token !== 'string') {
      return res.status(400).json({ message: 'Invalid verification token' });
    }

    const hashed = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({ twoFactorEmailSetupToken: hashed });
    if (!user || !user.twoFactorEmailSetupExpires || user.twoFactorEmailSetupExpires < new Date()) {
      return res.status(400).json({ message: 'Verification token invalid or expired' });
    }

    user.twoFactorEnabled = true;
    user.twoFactorMethod = 'email';
    user.twoFactorEmailSetupToken = null;
    user.twoFactorEmailSetupExpires = null;
    await user.save();

    await AuditLog.create({
      user: user._id,
      action: ActionType.UPDATE,
      entityType: 'User',
      entityId: user._id,
      description: `Two-factor authentication enabled via email`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success'
    });

    res.json({ message: 'Email two-factor authentication enabled successfully' });
  } catch (error) {
    console.error('Email 2FA verify setup error:', error);
    res.status(500).json({ message: 'Error verifying email 2FA setup', error: getErrorMessage(error) });
  }
};

// Email-based 2FA: verify login link and return token
export const verifyEmail2FALogin = async (req: Request, res: Response) => {
  try {
    const { token } = (req.query as any) || {};
    if (!token || typeof token !== 'string') {
      return res.status(400).json({ message: 'Invalid verification token' });
    }

    const hashed = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({ twoFactorEmailLoginToken: hashed });
    if (!user || !user.twoFactorEmailLoginExpires || user.twoFactorEmailLoginExpires < new Date()) {
      return res.status(400).json({ message: 'Login verification token invalid or expired' });
    }

    // Clear token and finalize login
    user.twoFactorEmailLoginToken = null;
    user.twoFactorEmailLoginExpires = null;
    user.lastLogin = new Date();
    await user.save();

    const jwtToken = generateToken(user._id.toString());

    await AuditLog.create({
      user: user._id,
      action: ActionType.USER_LOGIN,
      entityType: 'Authentication',
      description: `Login verified via email link`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success'
    });

    const { password: _pw, twoFactorSecret: _2fa, ...userResponse } = user.toObject();
    res.json({ message: 'Login verified', token: jwtToken, user: userResponse });
  } catch (error) {
    console.error('Email 2FA login verify error:', error);
    res.status(500).json({ message: 'Error verifying login via email', error: getErrorMessage(error) });
  }
};

// Disable 2FA
export const disable2FA = async (req: Request, res: Response) => {
  try {
    const { password } = req.body;
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Verify password
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({ message: 'Invalid password' });
    }

    // Disable 2FA
    user.twoFactorEnabled = false;
    user.twoFactorSecret = null;
    user.twoFactorMethod = null;
    user.twoFactorEmailSetupToken = null;
    user.twoFactorEmailSetupExpires = null;
    user.twoFactorEmailLoginToken = null;
    user.twoFactorEmailLoginExpires = null;
    await user.save();

    // Log the action
    await AuditLog.create({
      user: user._id,
      action: ActionType.UPDATE,
      entityType: 'User',
      entityId: user._id,
      description: `Two-factor authentication disabled`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success'
    });

    res.json({ message: 'Two-factor authentication disabled successfully' });
  } catch (error) {
    console.error('2FA disable error:', error);
    res.status(500).json({ message: 'Error disabling 2FA', error: getErrorMessage(error) });
  }
};

// Get current user profile
export const getProfile = async (req: Request, res: Response) => {
  try {
    const user = await User.findById(req.user.id).select('-password -twoFactorSecret');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json(user);
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ message: 'Error fetching profile', error: getErrorMessage(error) });
  }
};

// Update user profile
export const updateProfile = async (req: Request, res: Response) => {
  try {
    const { username, email } = req.body;
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Check if email/username is already taken by another user
    if (email && email !== user.email) {
      const existingUser = await User.findOne({ email, _id: { $ne: user._id } });
      if (existingUser) {
        return res.status(400).json({ message: 'Email already in use' });
      }
    }

    if (username && username !== user.username) {
      const existingUser = await User.findOne({ username, _id: { $ne: user._id } });
      if (existingUser) {
        return res.status(400).json({ message: 'Username already in use' });
      }
    }

    // Store original data for audit log
    const originalData = user.toObject();

    // Update user
    if (username) user.username = username;
    if (email) user.email = email;

    await user.save();

    // Log the action
    await AuditLog.create({
      user: user._id,
      action: ActionType.UPDATE,
      entityType: 'User',
      entityId: user._id,
      description: `Profile updated`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      changes: {
        before: originalData,
        after: user.toObject()
      },
      status: 'success'
    });

    const { password: _pw2, twoFactorSecret: _2fa2, ...userResponse } = user.toObject();

    res.json({
      message: 'Profile updated successfully',
      user: userResponse
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ message: 'Error updating profile', error: getErrorMessage(error) });
  }
};

// Change password
export const changePassword = async (req: Request, res: Response) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Verify current password
    const isCurrentPasswordValid = await user.comparePassword(currentPassword);
    if (!isCurrentPasswordValid) {
      return res.status(401).json({ message: 'Current password is incorrect' });
    }

    // Update password
    user.password = newPassword;
    await user.save();

    // Log the action
    await AuditLog.create({
      user: user._id,
      action: ActionType.PASSWORD_CHANGE,
      entityType: 'User',
      entityId: user._id,
      description: `Password changed`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success'
    });

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ message: 'Error changing password', error: getErrorMessage(error) });
  }
};

// Get all users (admin only)
export const getUsers = async (req: Request, res: Response) => {
  try {
    const {
      page = 1,
      limit = 10,
      role,
      isActive,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const filter: any = {};
    if (role) filter.role = role;
    if (isActive !== undefined) filter.isActive = isActive === 'true';

    const skip = (Number(page) - 1) * Number(limit);
    const sort: Record<string, 1 | -1> = { [String(sortBy)]: sortOrder === 'desc' ? -1 : 1 };

    const users = await User.find(filter)
      .select('-password -twoFactorSecret')
      .sort(sort)
      .skip(skip)
      .limit(Number(limit));

    const total = await User.countDocuments(filter);

    res.json({
      users,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total,
        pages: Math.ceil(total / Number(limit))
      }
    });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ message: 'Error fetching users', error: getErrorMessage(error) });
  }
};

// Update user role (admin only)
export const updateUserRole = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { role } = req.body;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const originalRole = user.role;
    user.role = role;
    await user.save();

    // Log the action
    await AuditLog.create({
      user: req.user.id,
      action: ActionType.ROLE_CHANGE,
      entityType: 'User',
      entityId: user._id,
      description: `User role changed from ${originalRole} to ${role}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      metadata: {
        previousRole: originalRole,
        newRole: role,
        targetUser: user.username
      },
      status: 'success'
    });

    const { password: _pw3, twoFactorSecret: _2fa3, ...userResponse } = user.toObject();

    res.json({
      message: 'User role updated successfully',
      user: userResponse
    });
  } catch (error) {
    console.error('Update user role error:', error);
    res.status(500).json({ message: 'Error updating user role', error: getErrorMessage(error) });
  }
};

// Deactivate/activate user (admin only)
export const toggleUserStatus = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.isActive = !user.isActive;
    await user.save();

    // Log the action
    await AuditLog.create({
      user: req.user.id,
      action: ActionType.UPDATE,
      entityType: 'User',
      entityId: user._id,
      description: `User ${user.isActive ? 'activated' : 'deactivated'}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success'
    });

    const { password: _pw4, twoFactorSecret: _2fa4, ...userResponse } = user.toObject();

    res.json({
      message: `User ${user.isActive ? 'activated' : 'deactivated'} successfully`,
      user: userResponse
    });
  } catch (error) {
    console.error('Toggle user status error:', error);
    res.status(500).json({ message: 'Error updating user status', error: getErrorMessage(error) });
  }
};

// Dev-only: Reset a user's state for troubleshooting (disable 2FA, activate, reset password/role)
export const devResetUser = async (req: Request, res: Response) => {
  try {
    if (process.env.NODE_ENV === 'production') {
      return res.status(403).json({ message: 'Dev reset is disabled in production' });
    }

    const { identifier, newPassword, role } = req.body as {
      identifier?: string;
      newPassword?: string;
      role?: UserRole;
    };

    if (!identifier || typeof identifier !== 'string') {
      return res.status(400).json({ message: 'Identifier (email or username) is required' });
    }

    const isEmail = identifier.includes('@');
    const lookup = isEmail
      ? { email: identifier.toLowerCase() }
      : { username: identifier };

    const user = await User.findOne(lookup);
    if (!user) {
      return res.status(404).json({ message: 'User not found for provided identifier' });
    }

    // Apply reset actions
    user.twoFactorEnabled = false;
    user.twoFactorSecret = undefined as any;
    user.isActive = true;
    if (role && Object.values(UserRole).includes(role)) {
      user.role = role;
    }
    if (newPassword && typeof newPassword === 'string' && newPassword.length >= 6) {
      user.password = newPassword;
    }

    await user.save();

    await AuditLog.create({
      user: req.user?.id || user._id,
      action: ActionType.UPDATE,
      entityType: 'User',
      entityId: user._id,
      description: `Dev reset applied to user ${user.username}`,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent') || '',
      status: 'success',
      metadata: {
        resetFields: ['twoFactorEnabled=false', 'twoFactorSecret=null', 'isActive=true', newPassword ? 'password=updated' : 'password=unchanged', role ? `role=${role}` : 'role=unchanged']
      }
    });

    const { password: _pw5, twoFactorSecret: _2fa5, ...userResponse } = user.toObject();
    return res.json({
      message: 'Dev reset applied successfully',
      user: userResponse
    });
  } catch (error) {
    console.error('Dev reset user error:', error);
    res.status(500).json({ message: 'Error applying dev reset', error: getErrorMessage(error) });
  }
};