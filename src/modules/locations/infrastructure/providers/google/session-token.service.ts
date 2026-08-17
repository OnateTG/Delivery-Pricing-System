export interface SessionTokenEntry {
  query: string;
  bias?: {
    rectangle?: { sw: { latitude: number; longitude: number }; ne: { latitude: number; longitude: number } };
    circle?: { center: { latitude: number; longitude: number }; radiusMeters: number };
    countryCodes?: string[];
  };
  createdAt: number;
  expiresAt: number;
}

const SESSION_TTL_MS = 120_000; // 2 minutes idle timeout
const sessionTokens = new Map<string, SessionTokenEntry>();

export class SessionTokenService {
  createOrReuseSession(query: string, bias?: SessionTokenEntry['bias']): string {
    const now = Date.now();

    for (const [token, entry] of sessionTokens.entries()) {
      if (now > entry.expiresAt) {
        sessionTokens.delete(token);
        continue;
      }
      if (entry.query === query && JSON.stringify(entry.bias) === JSON.stringify(bias)) {
        entry.expiresAt = now + SESSION_TTL_MS;
        return token;
      }
    }

    const token = `session_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    sessionTokens.set(token, {
      query,
      bias,
      createdAt: now,
      expiresAt: now + SESSION_TTL_MS,
    });
    return token;
  }

  endSession(token: string): void {
    sessionTokens.delete(token);
  }

  expireSessions(): void {
    const now = Date.now();
    for (const [token, entry] of sessionTokens.entries()) {
      if (now > entry.expiresAt) {
        sessionTokens.delete(token);
      }
    }
  }
}