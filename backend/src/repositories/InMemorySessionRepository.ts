import { ISessionRepository } from '../interfaces/IAuthenticationService';
import { AuthSession } from '../types/auth';

export class InMemorySessionRepository implements ISessionRepository {
  private sessions: Map<string, AuthSession> = new Map();
  private userSessions: Map<string, Set<string>> = new Map(); // userId -> Set of sessionIds

  async create(sessionData: Omit<AuthSession, 'id'>): Promise<AuthSession> {
    const session: AuthSession = {
      ...sessionData
    };

    this.sessions.set(session.sessionId, session);

    // Update user sessions index
    if (!this.userSessions.has(session.userId)) {
      this.userSessions.set(session.userId, new Set());
    }
    this.userSessions.get(session.userId)!.add(session.sessionId);

    return session;
  }

  async findById(sessionId: string): Promise<AuthSession | null> {
    return this.sessions.get(sessionId) || null;
  }

  async findByUserId(userId: string): Promise<AuthSession[]> {
    const sessionIds = this.userSessions.get(userId);
    if (!sessionIds) return [];

    const sessions: AuthSession[] = [];
    for (const sessionId of sessionIds) {
      const session = this.sessions.get(sessionId);
      if (session) {
        sessions.push(session);
      }
    }

    return sessions;
  }

  async update(sessionId: string, updates: Partial<AuthSession>): Promise<AuthSession> {
    const existingSession = this.sessions.get(sessionId);
    if (!existingSession) {
      throw new Error('Session not found');
    }

    const updatedSession = { ...existingSession, ...updates };
    this.sessions.set(sessionId, updatedSession);
    return updatedSession;
  }

  async delete(sessionId: string): Promise<boolean> {
    const session = this.sessions.get(sessionId);
    if (!session) return false;

    // Remove from user sessions index
    const userSessionIds = this.userSessions.get(session.userId);
    if (userSessionIds) {
      userSessionIds.delete(sessionId);
      if (userSessionIds.size === 0) {
        this.userSessions.delete(session.userId);
      }
    }

    return this.sessions.delete(sessionId);
  }

  async deleteByUserId(userId: string): Promise<boolean> {
    const sessionIds = this.userSessions.get(userId);
    if (!sessionIds) return true;

    let deletedCount = 0;
    for (const sessionId of sessionIds) {
      if (this.sessions.delete(sessionId)) {
        deletedCount++;
      }
    }

    this.userSessions.delete(userId);
    return deletedCount > 0;
  }

  async cleanup(): Promise<number> {
    const now = new Date();
    let cleanedCount = 0;

    for (const [sessionId, session] of this.sessions.entries()) {
      if (session.expiresAt < now) {
        await this.delete(sessionId);
        cleanedCount++;
      }
    }

    return cleanedCount;
  }

  // Utility methods for testing
  clear(): void {
    this.sessions.clear();
    this.userSessions.clear();
  }

  size(): number {
    return this.sessions.size;
  }
}