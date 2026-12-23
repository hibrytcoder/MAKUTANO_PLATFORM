
"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  apiRequest,
  saveAccessToken,
  saveAuthUser,
} from "@/src/lib/api";


import {
  X,
  Eye,
  EyeOff,
  Mail,
  Lock,
  Smartphone,
  QrCode,
} from "lucide-react";

type LoginApiResponse = {
  success: boolean;
  message: string;
  data?: {
    access_token: string;
    token_type: string;
    expires_in: number;
    user: {
      id: string;
      full_name: string;
      email: string | null;
      phone: string;
      role: string;
    };
  };
};


export default function LoginModal() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [emailOrPhone, setEmailOrPhone] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleCloseLogin = () => {
    router.back();
  };

  

  // handle login functions 

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();

  setStatus("");
  setIsLoading(true);

  try {
    const response = await apiRequest<LoginApiResponse>("/auth/login", {
      method: "POST",
      body: {
        identifier: emailOrPhone.trim(),
        password,
      },
    });

    if (!response.success || !response.data?.access_token) {
      throw new Error(response.message || "Login failed.");
    }

    saveAccessToken(response.data.access_token);
    saveAuthUser(response.data.user);

    const role = response.data.user.role.toLowerCase();

    if (role === "supplier") {
      router.replace("/seller");
    } else if (role === "transporter") {
      router.replace("/transporter/services");
    } else if (role === "admin") {
      router.replace("/internal-ops");
    } else {
      const returnTo = searchParams.get("returnTo");
      router.replace(returnTo && returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "/");
    }

  } catch (error) {
    setStatus(
      error instanceof Error
        ? error.message
        : "Unable to log in. Please try again."
    );
  } finally {
    setIsLoading(false);
  }
};



  const handleSocialLogin = (provider: string) => {
    setStatus(`${provider} sign-in is not connected yet.`);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/60 px-3 py-6 backdrop-blur-md sm:px-6">
      <div className="relative my-auto w-full max-w-5xl overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-2xl dark:border-slate-700/60 dark:bg-[#182235]">
        {/* Close Button */}
        <button
          type="button"
          onClick={handleCloseLogin}
          aria-label="Close login"
          className="absolute right-3 top-3 z-30 flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-700/70 dark:hover:text-white"
        >
          <X size={21} strokeWidth={2} />
        </button>

        <div className="grid min-h-[620px] grid-cols-1 md:grid-cols-2">
          {/* Left Image Section */}
          <div className="relative hidden min-h-full flex-col justify-between overflow-hidden bg-slate-100 p-8 dark:bg-[#111827] md:flex lg:p-10">
            <div
              className="absolute inset-0 bg-cover bg-center"
              style={{
                backgroundImage:
                  "url('/images/makutano-partners.png')",
              }}
            />

            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-slate-950/10" />

            <div className="relative z-10">
              <div className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold tracking-wider text-white backdrop-blur-md">
                {/* M MARKETPLACE */}
              </div>
            </div>

            <div className="relative z-10 max-w-md">
              <h2 className="mb-4 text-3xl font-bold leading-tight text-white lg:text-4xl">
                Build smarter.
                <br />
                Deliver better.
              </h2>

              <p className="max-w-sm text-sm leading-7 text-slate-200 lg:text-base">
                Connect with trusted suppliers, source construction materials,
                book freight services, and manage your deliveries from one
                platform.
              </p>

              <div className="mt-8 flex items-center gap-2">
                <span className="h-1.5 w-8 rounded-full bg-white" />
                <span className="h-1.5 w-3 rounded-full bg-white/40" />
                <span className="h-1.5 w-3 rounded-full bg-white/40" />
              </div>
            </div>
          </div>

          {/* Right Login Section */}
          <div className="flex flex-col justify-center px-5 py-12 sm:px-9 lg:px-12">
            <div className="mx-auto w-full max-w-md">
              {/* Heading */}
              <div className="mb-7 text-xl tracking-tight flex justify-center text-yellow-200">
                You can Login with 
              </div>

              {/* Social Login */}
              <div className="grid grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => handleSocialLogin("Google")}
                  className="flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <span className="text-lg font-bold text-[#4285F4]">G</span>
                  <span className="hidden sm:inline">Google</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSocialLogin("Facebook")}
                  className="flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <span className="text-lg font-bold text-[#1877F2]">f</span>
                  <span className="hidden sm:inline">Facebook</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSocialLogin("LinkedIn")}
                  className="flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0F172A] dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <span className="text-base font-bold text-[#0A66C2]">in</span>
                  <span className="hidden sm:inline">LinkedIn</span>
                </button>
              </div>

              {/* Divider */}
              <div className="my-7 flex items-center gap-4">
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
                <span className="text-xs font-medium  tracking-wider text-slate-400">
                  Or continue with
                </span>
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
              </div>

              {/* Login Form */}
              <form onSubmit={handleLogin} className="space-y-5">
                <div>
                  

                  <div className="relative">
                    <Mail
                      size={18}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />

                    <input
                      id="emailOrPhone"
                      type="text"
                      value={emailOrPhone}
                      onChange={(event) =>
                        setEmailOrPhone(event.target.value)
                      }
                      placeholder="Enter your email or phone number"
                      required
                      className="h-12 w-full rounded-lg border border-slate-200 bg-slate-50 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-[#0F172A] dark:text-white dark:placeholder:text-slate-500"
                    />
                  </div>
                </div>

                <div>
                 

                  <div className="relative">
                    <Lock
                      size={18}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />

                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="Enter your password"
                      required
                      className="h-12 w-full rounded-lg border border-slate-200 bg-slate-50 pl-11 pr-12 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-[#0F172A] dark:text-white dark:placeholder:text-slate-500"
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-slate-700 dark:hover:text-white"
                    >
                      {showPassword ? (
                        <EyeOff size={18} />
                      ) : (
                        <Eye size={18} />
                      )}
                    </button>
                  </div>
                </div>

                {/* Remember Me and Forgot Password */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(event) =>
                        setRememberMe(event.target.checked)
                      }
                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 dark:border-slate-600 dark:bg-[#0F172A]"
                    />
                    Remember me
                  </label>

                  <Link
                    href="/forgot-password"
                    className="text-sm font-semibold text-blue-600 transition hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                  >
                    Forgot password?
                  </Link>
                </div>

                {/* Submit */}
              <button
                  type="submit"
                  disabled={isLoading}
                  className="flex h-12 w-full items-center justify-center rounded-lg bg-blue-600 px-5 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isLoading ? "Logging in..." : "Log in"}
                </button>

                {/* Status Message */}
                {status && (
                  <div
                    role="status"
                    className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-700 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300"
                  >
                    {status}
                  </div>
                )}
              </form>

              {/* Create Account */}
              <div className="mt-7 text-center text-sm text-slate-500 dark:text-slate-400">
                Don't have an account?{" "}
                <Link
                  href="/register"
                  className="font-bold text-blue-600 transition hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                >
                  Create account
                </Link>
              </div>

              {/* QR Sign In */}
              <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => handleSocialLogin("QR code")}
                  className="flex w-full items-center justify-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400"
                >
                  <QrCode size={18} />
                  Sign in with QR code
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}



