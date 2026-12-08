"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useToast } from "@/components/ui/ToastContext";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { CaptchaBox } from "@/components/shared/CaptchaBox";
import { apiClient } from "@/lib/api-client";
import { getHomeRouteForRole } from "@/lib/rbac";
import { useAuth } from "@/lib/auth-context";
import { useBrand } from "@/lib/brand-context";
import { BrandLogo } from "@/components/shared/BrandLogo";
import {
  Lock,
  Mail,
  ArrowRight,
  Eye,
  EyeOff,
  AlertCircle,
  ShieldCheck,
  Loader2,
  MessageSquare,
  Users,
  Sparkles,
} from "lucide-react";

export function CommonLoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { setAuthenticatedUser } = useAuth();
  const { brand } = useBrand();

  const [emailOrPhone, setEmailOrPhone] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [errorCode, setErrorCode] = useState<string | null>(null);

  // CAPTCHA State
  const [captchaId, setCaptchaId] = useState("");
  const [captchaImage, setCaptchaImage] = useState("");
  const [captchaCode, setCaptchaCode] = useState("");
  const [isCaptchaLoading, setIsCaptchaLoading] = useState(false);
  const [captchaError, setCaptchaError] = useState("");

  const fetchCaptcha = useCallback(async (previousId?: string) => {
    setIsCaptchaLoading(true);
    setCaptchaError("");
    try {
      const res = await apiClient.getCaptcha(previousId);
      if (res.success && res.data?.captchaId) {
        setCaptchaId(res.data.captchaId);
        setCaptchaImage(res.data.captchaImage);
        setCaptchaCode("");
      } else {
        setCaptchaError(res.error || "Failed to load security challenge");
      }
    } catch {
      setCaptchaError("Network error loading CAPTCHA");
    } finally {
      setIsCaptchaLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.classList.remove("dark");
    }
    fetchCaptcha();
  }, [fetchCaptcha]);

  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError("");
    setErrorCode(null);
    setCaptchaError("");

    if (!emailOrPhone.trim()) {
      setError("Please enter your registered email address or mobile number.");
      return;
    }
    if (!password) {
      setError("Please enter your password.");
      return;
    }
    if (!captchaCode.trim()) {
      setCaptchaError("Please enter the 6-character security code shown above.");
      return;
    }

    setIsLoading(true);

    try {
      const res = await apiClient.login({
        email: emailOrPhone.trim(),
        password,
        captchaId,
        captchaCode: captchaCode.trim(),
        rememberMe,
      });

      if (res.success && res.data?.user && res.data?.accessToken) {
        setAuthenticatedUser(res.data.user, res.data.accessToken);
        const isAdmin = res.data.user.role === "SUPER_ADMIN" || res.data.user.role === "ADMIN";
        const targetRoute = getHomeRouteForRole(
          res.data.user.workspaceRole || (isAdmin ? "SUPERADMIN" : "CLIENT_OWNER"),
        );
        toast({
          title: "Authenticated",
          message: `Welcome back, ${res.data.user.name}`,
          type: "success",
        });

        router.push(targetRoute);
      } else {
        const errMsg = res.error || "Invalid email/mobile or password.";
        if (errMsg.toLowerCase().includes("captcha") || errMsg.toLowerCase().includes("security code")) {
          setCaptchaError(errMsg);
        } else {
          setErrorCode(res.code || null);
          setError(errMsg);
        }
        fetchCaptcha(captchaId);
      }
    } catch {
      setError("Unable to reach authentication server. Please try again.");
      fetchCaptcha(captchaId);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-page-root min-h-screen w-full flex flex-col lg:flex-row bg-[#F8FAFC] text-[#111827] selection:bg-[#101D35] selection:text-white">
      {/* LEFT SECTION (~45%): Deep Navy Brand Presentation */}
      <aside className="hidden lg:flex lg:w-[45%] bg-[#101D35] text-white relative overflow-hidden flex-col justify-between p-10 xl:p-14 shrink-0">
        {/* Subtle Geometric Connection Lines & Accents */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none opacity-[0.09]"
          viewBox="0 0 600 800"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="520" cy="140" r="180" stroke="#60A5FA" strokeWidth="1" />
          <circle cx="520" cy="140" r="110" stroke="#2DD4BF" strokeWidth="1" strokeDasharray="4 6" />
          <circle cx="80" cy="680" r="220" stroke="#2563EB" strokeWidth="1" />
          <path d="M 60 220 Q 280 340 520 140" stroke="#2DD4BF" strokeWidth="1.2" />
          <path d="M 80 680 Q 310 520 560 580" stroke="#60A5FA" strokeWidth="1" strokeDasharray="5 5" />
          <circle cx="520" cy="140" r="5" fill="#2DD4BF" />
          <circle cx="60" cy="220" r="4" fill="#60A5FA" />
          <circle cx="80" cy="680" r="5" fill="#2563EB" />
        </svg>

        {/* Subtle Corner Accent Glows */}
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#2563EB]/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-[#0D9488]/15 blur-3xl pointer-events-none" />

        {/* Top: Noxira Logo */}
        <div className="relative z-10">
          <BrandLogo variant="dark" size="lg" />
        </div>

        {/* Center: Headline, Supporting Copy & Feature Labels */}
        <div className="relative z-10 max-w-md space-y-6 my-auto py-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-medium text-slate-200">
            <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]" />
            <span>Unified Messaging Workspace</span>
          </div>

          <h2 className="text-3xl xl:text-[38px] font-bold tracking-tight text-white leading-[1.15]">
            Every conversation. One connected workspace.
          </h2>

          <p className="text-sm xl:text-base text-slate-300 leading-relaxed">
            Bring your business communication together. Connect with customers, manage conversations and empower your team.
          </p>

          {/* Feature Labels */}
          <div className="flex flex-wrap gap-2.5 pt-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] border border-white/10 text-xs font-medium text-slate-200">
              <MessageSquare className="w-3.5 h-3.5 text-[#60A5FA]" />
              <span>Messaging</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] border border-white/10 text-xs font-medium text-slate-200">
              <Sparkles className="w-3.5 h-3.5 text-[#2DD4BF]" />
              <span>Customer Engagement</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] border border-white/10 text-xs font-medium text-slate-200">
              <Users className="w-3.5 h-3.5 text-[#60A5FA]" />
              <span>Team Collaboration</span>
            </span>
          </div>
        </div>

        {/* Bottom: Tagline */}
        <div className="relative z-10 flex items-center justify-between text-xs text-slate-400 border-t border-white/10 pt-5">
          <span>{brand.applicationTagline || "Powering Business Communication"}</span>
          <span className="text-slate-500 font-mono text-[11px]">Enterprise Cloud</span>
        </div>
      </aside>

      {/* RIGHT SECTION (~55%): Centered Login Form */}
      <main className="flex-1 lg:w-[55%] bg-[#F8FAFC] flex flex-col justify-center items-center px-4 py-8 sm:px-8 lg:px-12 min-h-screen">
        <div className="w-full max-w-[600px] mx-auto">
          {/* Compact Mobile Brand Header */}
          <div className="lg:hidden flex flex-col items-center text-center mb-6">
            <BrandLogo variant="login" size="lg" />
            <p className="mt-2 text-xs text-[#64748B]">
              {brand.applicationTagline || "Powering Business Communication"}
            </p>
          </div>

          {/* Spacious Login Card */}
          <div className="bg-white border border-[#E2E8F0] rounded-[16px] shadow-[0_2px_12px_rgba(16,29,53,0.04)] p-6 sm:p-10">
            <div className="mb-7">
              <h1 className="sr-only">Sign in to {brand.applicationName}</h1>
              <div className="mb-2.5">
                <BrandLogo variant="login" size="lg" />
              </div>
              <p className="text-sm text-[#64748B]">
                Welcome back. Enter your credentials.
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-5">
              {error && errorCode === "ACCOUNT_SUSPENDED" ? (
                <div
                  role="alert"
                  className="rounded-[10px] bg-amber-50 border border-amber-200 p-3.5 flex items-start gap-2.5 text-xs text-amber-950"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <div className="space-y-1">
                    <div className="font-bold text-amber-950">Your Account Has Been Suspended</div>
                    <p className="text-amber-900 leading-relaxed">
                      Your Noxira account is currently suspended. You cannot access your workspace
                      at this time. Please contact your account administrator or Noxira support for
                      assistance.
                    </p>
                  </div>
                </div>
              ) : error ? (
                <div
                  role="alert"
                  className="rounded-[10px] bg-rose-50 border border-rose-200 p-3.5 flex items-start gap-2.5 text-xs text-rose-700 font-medium"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <div className="space-y-0.5">
                    {errorCode === "ACCOUNT_PENDING" && (
                      <div className="font-bold text-rose-800">Account Awaiting Approval</div>
                    )}
                    {errorCode === "ACCOUNT_DEACTIVATED" && (
                      <div className="font-bold text-rose-800">Account Deactivated</div>
                    )}
                    {errorCode === "ACCOUNT_LOCKED" && (
                      <div className="font-bold text-rose-800">Account Temporarily Locked</div>
                    )}
                    <span>{error}</span>
                  </div>
                </div>
              ) : null}

              {/* 1. Email or Registered Mobile */}
              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-2">
                  Email or Registered Mobile
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    type="text"
                    value={emailOrPhone}
                    onChange={(e) => setEmailOrPhone(e.target.value)}
                    placeholder="name@company.com"
                    className="h-[52px] pl-10 pr-4 rounded-[10px] border-[#E2E8F0] text-[#111827] placeholder:text-slate-400 focus:border-[#2563EB] focus:ring-[#2563EB]/20"
                    autoComplete="username"
                    disabled={isLoading}
                  />
                </div>
              </div>

              {/* 2. Password */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-semibold text-[#111827]">
                    Password
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-xs font-medium text-[#2563EB] hover:text-blue-700 hover:underline transition-colors"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-[52px] pl-10 pr-11 rounded-[10px] border-[#E2E8F0] text-[#111827] placeholder:text-slate-400 focus:border-[#2563EB] focus:ring-[#2563EB]/20"
                    autoComplete="current-password"
                    disabled={isLoading}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#111827] p-1 transition-colors"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* 3. Security Verification (CAPTCHA) - Single Horizontal Row on Desktop */}
              <CaptchaBox
                captchaId={captchaId}
                captchaImage={captchaImage}
                value={captchaCode}
                onChange={setCaptchaCode}
                onRefresh={() => fetchCaptcha(captchaId)}
                isLoading={isCaptchaLoading}
                error={captchaError}
                disabled={isLoading}
                layout="inline"
              />

              {/* 4. Keep me signed in & Role-based access */}
              <div className="flex items-center justify-between pt-0.5">
                <label className="inline-flex items-center gap-2 text-xs text-[#64748B] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    disabled={isLoading}
                    className="w-4 h-4 rounded border-[#E2E8F0] text-[#101D35] focus:ring-[#2563EB] cursor-pointer"
                  />
                  <span>Keep me signed in</span>
                </label>
                <span
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#64748B]"
                  title="Role-based access is enforced after authentication"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#059669]" />
                  <span>Role-based access</span>
                </span>
              </div>

              {/* 5. Full-width Deep Navy Sign In Button */}
              <Button
                type="submit"
                disabled={isLoading}
                className="w-full h-[56px] rounded-[10px] bg-[#101D35] hover:bg-[#182949] active:bg-[#0B1526] text-white text-sm font-semibold shadow-xs transition-all focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </Button>
            </form>
          </div>

          {/* Centered Footer */}
          <p className="mt-6 text-center text-xs text-[#64748B]">
            &copy; {new Date().getFullYear()} {brand.applicationName} &middot; Authorized Access Only
          </p>
        </div>
      </main>
    </div>
  );
}
