import { IUserRepository } from '../interfaces/IAuthenticationService';
import { UserProfile, VerificationLevel } from '../types/auth';
import crypto from 'crypto';

export class InMemoryUserRepository implements IUserRepository {
  private users: Map<string, UserProfile> = new Map();
  private addressIndex: Map<string, string> = new Map(); // address -> userId
  private emailIndex: Map<string, string> = new Map(); // email -> userId
  private socialIndex: Map<string, string> = new Map(); // provider:providerId -> userId

  async findById(id: string): Promise<UserProfile | null> {
    return this.users.get(id) || null;
  }

  async findByAddress(address: string): Promise<UserProfile | null> {
    const userId = this.addressIndex.get(address.toLowerCase());
    if (!userId) return null;
    return this.users.get(userId) || null;
  }

  async findByEmail(email: string): Promise<UserProfile | null> {
    const userId = this.emailIndex.get(email.toLowerCase());
    if (!userId) return null;
    return this.users.get(userId) || null;
  }

  async findBySocialLogin(provider: string, providerId: string): Promise<UserProfile | null> {
    const key = `${provider}:${providerId}`;
    const userId = this.socialIndex.get(key);
    if (!userId) return null;
    return this.users.get(userId) || null;
  }

  async create(userData: Partial<UserProfile>): Promise<UserProfile> {
    const id = crypto.randomUUID();
    const user: UserProfile = {
      id,
      username: userData.username || `user_${id.slice(0, 8)}`,
      displayName: userData.displayName || 'Anonymous User',
      email: userData.email,
      bio: userData.bio,
      address: userData.address,
      avatarNFT: userData.avatarNFT,
      socialLinks: userData.socialLinks || [],
      verificationStatus: userData.verificationStatus || VerificationLevel.UNVERIFIED,
      reputation: userData.reputation || 0,
      joinDate: userData.joinDate || new Date(),
      preferences: userData.preferences || {
        theme: 'auto',
        language: 'en',
        notifications: {
          email: true,
          push: true,
          engagement: true,
          rewards: true,
          governance: false
        },
        privacy: {
          profileVisibility: 'public',
          showWalletAddress: false,
          showRewards: true,
          allowDirectMessages: true
        }
      },
      socialLogins: userData.socialLogins || []
    };

    this.users.set(id, user);

    // Update indexes
    if (user.address) {
      this.addressIndex.set(user.address.toLowerCase(), id);
    }
    if (user.email) {
      this.emailIndex.set(user.email.toLowerCase(), id);
    }
    user.socialLogins.forEach(social => {
      const key = `${social.provider}:${social.providerId}`;
      this.socialIndex.set(key, id);
    });

    return user;
  }

  async update(id: string, updates: Partial<UserProfile>): Promise<UserProfile> {
    const existingUser = this.users.get(id);
    if (!existingUser) {
      throw new Error('User not found');
    }

    // Remove old indexes if they're being updated
    if (updates.address && existingUser.address !== updates.address) {
      if (existingUser.address) {
        this.addressIndex.delete(existingUser.address.toLowerCase());
      }
      this.addressIndex.set(updates.address.toLowerCase(), id);
    }

    if (updates.email && existingUser.email !== updates.email) {
      if (existingUser.email) {
        this.emailIndex.delete(existingUser.email.toLowerCase());
      }
      this.emailIndex.set(updates.email.toLowerCase(), id);
    }

    if (updates.socialLogins) {
      // Remove old social indexes
      existingUser.socialLogins.forEach(social => {
        const key = `${social.provider}:${social.providerId}`;
        this.socialIndex.delete(key);
      });

      // Add new social indexes
      updates.socialLogins.forEach(social => {
        const key = `${social.provider}:${social.providerId}`;
        this.socialIndex.set(key, id);
      });
    }

    const updatedUser = { ...existingUser, ...updates };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async delete(id: string): Promise<boolean> {
    const user = this.users.get(id);
    if (!user) return false;

    // Remove from indexes
    if (user.address) {
      this.addressIndex.delete(user.address.toLowerCase());
    }
    if (user.email) {
      this.emailIndex.delete(user.email.toLowerCase());
    }
    user.socialLogins.forEach(social => {
      const key = `${social.provider}:${social.providerId}`;
      this.socialIndex.delete(key);
    });

    return this.users.delete(id);
  }

  // Utility methods for testing
  clear(): void {
    this.users.clear();
    this.addressIndex.clear();
    this.emailIndex.clear();
    this.socialIndex.clear();
  }

  size(): number {
    return this.users.size;
  }
}