"use client";

import type React from "react";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InfoBanner } from "@/components/ui/queue-progress";
import { EasyQLogo } from "@/components/easyq-logo";
import { useAuth } from "@/components/auth/auth-provider";
import { GoogleButton, nextFromUrl } from "@/components/auth/google-button";
import { DemoLogins } from "@/components/auth/demo";
import { api, errorMessage } from "@/lib/api-client";
import { homeFor, safeNext } from "@/lib/auth-routing";
import { supabase } from "@/lib/supabase";
import { ArrowLeft, Eye, EyeOff, Loader2 } from "lucide-react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // A demo login sends the visitor to its own landing page; don't race it.
  const [demoStarting, setDemoStarting] = useState(false);
  const router = useRouter();
  const { status, me, enabled } = useAuth();

  // Already signed in (e.g. after a refresh): go straight on.
  useEffect(() => {
    if (status === "signed_in" && me && !demoStarting) router.replace(safeNext(nextFromUrl()) ?? homeFor(me));
  }, [status, me, router, demoStarting]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const client = supabase();
    if (!client) return setError("Sign-in isn't set up on this site yet.");
    setIsLoading(true);
    const { error: signInError } = await client.auth.signInWithPassword({ email: email.trim(), password });
    if (signInError) {
      setIsLoading(false);
      return setError(
        signInError.message === "Invalid login credentials"
          ? "That email and password don't match. Check them and try again."
          : signInError.message,
      );
    }
    try {
      router.replace(safeNext(nextFromUrl()) ?? homeFor(await api.account.me()));
    } catch (e) {
      setError(errorMessage(e));
      setIsLoading(false);
    }
  };

  const forgotPassword = async () => {
    setError(null);
    setNotice(null);
    const client = supabase();
    if (!client) return setError("Sign-in isn't set up on this site yet.");
    if (!email.trim()) return setError("Enter your email above first, then tap Forgot password.");
    const { error: resetError } = await client.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (resetError) return setError(resetError.message);
    setNotice(`If ${email.trim()} has an account, a link to set a new password is on its way.`);
  };

  return (
    <div className="min-h-screen bg-surface p-4 text-ink sm:p-6">
      <div className="mx-auto grid min-h-[calc(100vh-2rem)] max-w-[1400px] overflow-hidden rounded-panel bg-white lg:grid-cols-2">
        {/* ------------------------------------------------------- Form */}
        <div className="flex flex-col justify-between p-6 sm:p-10">
          <div className="flex items-center justify-between">
            <EasyQLogo markClassName="h-5 w-5" />
            <Link
              href="/"
              className="flex items-center gap-1.5 text-caption text-slate transition-colors hover:text-ink"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to home
            </Link>
          </div>

          <div className="mx-auto w-full max-w-sm py-12">
            <h1 className="text-h2">Welcome back</h1>
            <p className="mt-2 text-body text-slate">
              Log in to run your queue.
            </p>

            <GoogleButton next={safeNext(nextFromUrl())} onError={setError} className="mt-8" />
            <div className="my-6 flex items-center gap-3 text-caption text-slate">
              <span className="h-px flex-1 bg-mist" /> or <span className="h-px flex-1 bg-mist" />
            </div>

            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <Label htmlFor="email" className="text-label">
                  Email
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="neha@cityclinic.in"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="mt-2 h-11 rounded-field border-mist bg-white"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="password" className="text-label">
                    Password
                  </Label>
                  <button
                    type="button"
                    onClick={() => void forgotPassword()}
                    className="text-caption font-semibold text-indigo hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative mt-2">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="h-11 rounded-field border-mist bg-white pr-11"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((shown) => !shown)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate transition-colors hover:text-ink"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="md44"
                disabled={isLoading}
                className="w-full"
              >
                {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                Log in
              </Button>
            </form>

            {error && (
              <p role="alert" className="mt-5 rounded-field bg-error px-4 py-3 text-label font-normal text-[#8A2418]">
                {error}
              </p>
            )}
            {notice && <InfoBanner className="mt-5">{notice}</InfoBanner>}
            {!enabled && (
              <InfoBanner className="mt-5">
                Sign-in needs the Supabase settings (NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY).
              </InfoBanner>
            )}

            {enabled && <DemoLogins onStart={() => setDemoStarting(true)} />}

            <p className="mt-6 text-center text-body text-slate">
              New to easyQ?{" "}
              <Link href="/setup" className="font-semibold text-ink underline-offset-4 hover:underline">
                Create an account
              </Link>
            </p>
          </div>

          <p className="text-caption text-slate">
            Counter staff: use the invite link your manager sent you.
            Just here to join a line? Scan the QR code at the counter instead.
          </p>
        </div>

        {/* ------------------------------------------------------ Artwork */}
        <div className="photo-hero photo-scrim relative hidden min-h-[520px] lg:block">
          <div className="absolute bottom-8 left-8 right-8 z-10 rounded-card bg-white/95 p-5 backdrop-blur">
            <p className="text-caption text-slate">Now serving</p>
            <p className="text-h2">A-27</p>
            <p className="mt-1 text-caption text-slate">
              City Clinic · General consultation
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
