import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Compass, Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useDocumentTitle } from "@/hooks/use-document-title";

export default function AuthPage() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { login, signup } = useAuth();
  useDocumentTitle(mode === "login" ? "Sign in" : "Create account");

  const action = mode === "login" ? login : signup;
  const error = action.error instanceof Error ? action.error.message : null;

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    action.mutate({ email, password });
  };

  const switchMode = () => {
    login.reset();
    signup.reset();
    setMode(mode === "login" ? "signup" : "login");
  };

  return (
    <main className="min-h-screen w-full flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Compass className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-semibold">Career Tracker</h1>
          <p className="text-muted-foreground">
            A calm, structured job search companion built for neurodivergent job seekers.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{mode === "login" ? "Sign in" : "Create your account"}</CardTitle>
            <CardDescription>
              {mode === "login"
                ? "Welcome back. Pick up where you left off."
                : "It takes about a minute. You can change everything later."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSubmit} className="space-y-4" noValidate>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  data-testid="input-email"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                  aria-describedby={mode === "signup" ? "password-hint" : undefined}
                  data-testid="input-password"
                />
                {mode === "signup" && (
                  <p id="password-hint" className="text-sm text-muted-foreground">At least 8 characters.</p>
                )}
              </div>

              {error && (
                <p role="alert" className="text-sm text-destructive" data-testid="text-auth-error">
                  {error}
                </p>
              )}

              <Button type="submit" className="w-full" disabled={action.isPending} data-testid="button-auth-submit">
                {action.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
                {mode === "login" ? "Sign in" : "Create account"}
              </Button>
            </form>

            <div className="mt-4 text-center text-sm">
              <span className="text-muted-foreground">
                {mode === "login" ? "New here?" : "Already have an account?"}
              </span>{" "}
              <button
                type="button"
                onClick={switchMode}
                className="text-primary underline-offset-4 hover:underline font-medium"
                data-testid="button-switch-auth-mode"
              >
                {mode === "login" ? "Create an account" : "Sign in"}
              </button>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
