import { AsyncLocalStorage } from "async_hooks";

/**
 * Request-scoped "who is the current user" context.
 *
 * Every storage method reads the current user id from here and scopes its
 * queries to it, so route handlers never have to pass a user id around.
 * - HTTP requests: the auth middleware wraps each request in `runWithUser`.
 * - Background jobs (scheduler, cron): wrap each user's work in `runWithUser`.
 */
const userContext = new AsyncLocalStorage<{ userId: string }>();

export function runWithUser<T>(userId: string, fn: () => T): T {
  return userContext.run({ userId }, fn);
}

/** Returns the current user id, or throws if called outside a user context. */
export function currentUserId(): string {
  const ctx = userContext.getStore();
  if (!ctx) {
    throw new Error("No user context: data access must happen inside runWithUser()");
  }
  return ctx.userId;
}

export function hasUserContext(): boolean {
  return userContext.getStore() !== undefined;
}
