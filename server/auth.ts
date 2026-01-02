import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getDb } from './_core/db';
import { users } from '../drizzle/schema';
import { eq } from 'drizzle-orm';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const JWT_EXPIRES_IN = '7d';

export interface JWTPayload {
  userId: number;
  email: string;
  role: string;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hashedPassword: string): Promise<boolean> {
  return bcrypt.compare(password, hashedPassword);
}

export function generateToken(payload: JWTPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

export function verifyToken(token: string): JWTPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as JWTPayload;
  } catch {
    return null;
  }
}

export async function registerUser(email: string, password: string, name?: string) {
  const db = await getDb();
  if (!db) throw new Error('Database not available');

  // Check if user already exists
  const existingUser = await db.select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existingUser.length > 0) {
    throw new Error('Email already registered');
  }

  // Hash password and create user
  const hashedPassword = await hashPassword(password);
  
  const [newUser] = await db.insert(users)
    .values({
      email,
      password: hashedPassword,
      name: name || email.split('@')[0],
      loginMethod: 'email',
    })
    .$returningId();

  return { userId: newUser.id };
}

export async function loginUser(email: string, password: string) {
  const db = await getDb();
  if (!db) throw new Error('Database not available');

  // Find user by email
  const [user] = await db.select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (!user) {
    throw new Error('Invalid email or password');
  }

  if (!user.password) {
    throw new Error('Please use OAuth to login');
  }

  // Verify password
  const isValid = await verifyPassword(password, user.password);
  if (!isValid) {
    throw new Error('Invalid email or password');
  }

  // Update last signed in
  await db.update(users)
    .set({ lastSignedIn: new Date() })
    .where(eq(users.id, user.id));

  // Generate token
  const token = generateToken({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  return {
    token,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
  };
}

export async function getUserFromToken(token: string) {
  const payload = verifyToken(token);
  if (!payload) return null;

  const db = await getDb();
  if (!db) return null;

  const [user] = await db.select()
    .from(users)
    .where(eq(users.id, payload.userId))
    .limit(1);

  return user || null;
}
