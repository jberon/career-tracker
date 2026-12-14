import { useQuery, useMutation } from "@tanstack/react-query";
import { getQueryFn, queryClient } from "@/lib/queryClient";

export type AuthUser = { id: string; email: string };

async function postJson(url: string, body?: unknown): Promise<any> {
  const res = await fetch(url, {
    method: "POST",
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
    credentials: "include",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || "Something went wrong. Please try again.");
  }
  return data;
}

export function useAuth() {
  const { data: user, isLoading } = useQuery<AuthUser | null>({
    queryKey: ["/api/auth/me"],
    queryFn: getQueryFn({ on401: "returnNull" }),
  });

  // Each account has its own data, so drop everything cached for the previous session.
  // Keep the "/api/auth/me" query itself and update it: the screen is watching it, and
  // removing it (as queryClient.clear() did) left the page stuck until a reload.
  const resetAndSet = (u: AuthUser | null) => {
    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== "/api/auth/me" });
    queryClient.setQueryData(["/api/auth/me"], u);
  };

  const login = useMutation({
    mutationFn: (creds: { email: string; password: string }) => postJson("/api/auth/login", creds),
    onSuccess: (u: AuthUser) => resetAndSet(u),
  });

  const signup = useMutation({
    mutationFn: (creds: { email: string; password: string }) => postJson("/api/auth/signup", creds),
    onSuccess: (u: AuthUser) => resetAndSet(u),
  });

  const logout = useMutation({
    mutationFn: () => postJson("/api/auth/logout"),
    onSuccess: () => resetAndSet(null),
  });

  return { user: user ?? null, isLoading, login, signup, logout };
}
