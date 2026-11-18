"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { notifyError, notifySuccess, notifyWarning } from "@/lib/notify";
import { describeError } from "@/lib/log";
import { useApp } from "@/components/app-context";
import {
  clearCredential,
  isCredentialExpired,
  readCredential,
} from "@/lib/auth";
import { ArrowLeftIcon, BookOpenIcon } from "lucide-react";

const SCOPE = "login";
const CODE_PATTERN = /^[a-zA-Z0-9]{4}$/;

type Step = "credentials" | "captcha";

interface LoginResponse {
  error?: string;
  captcha?: string;
  need_captcha?: boolean;
  retry?: "credentials" | "captcha";
  access_token?: string;
  mac_key?: string;
}

/** Only allow same-site paths as post-login redirect targets. */
function safeRedirect(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/";
  return value;
}

async function postLogin(payload: Record<string, string>): Promise<{
  ok: boolean;
  status: number;
  data: LoginResponse;
}> {
  const resp = await fetch("/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await resp.json().catch(() => ({}))) as LoginResponse;
  return { ok: resp.ok, status: resp.status, data };
}

/**
 * Failures are reported as short toasts (the app alert layer) plus a console
 * entry — never as raw upstream text inside the page.
 */
function LoginCard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useApp();
  const redirect = safeRedirect(searchParams.get("redirect"));

  const [step, setStep] = useState<Step>("credentials");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [captcha, setCaptcha] = useState("");
  const [loading, setLoading] = useState(false);
  const codeInputRef = useRef<HTMLInputElement>(null);

  // Already logged in (and token still valid): skip the page.
  useEffect(() => {
    const stored = readCredential();
    if (!stored) return;
    if (isCredentialExpired(stored)) {
      clearCredential();
      return;
    }
    router.replace(redirect);
  }, [router, redirect]);

  /** Ask the server for a fresh captcha image (and a fresh smartedu session). */
  async function fetchCaptcha(): Promise<string | null> {
    const { ok, status, data } = await postLogin({ phone: phone.trim(), password });
    if (!ok || !data.captcha) {
      notifyError(SCOPE, data.error || "获取验证码失败", `HTTP ${status}`);
      return null;
    }
    return data.captcha;
  }

  async function handleCredentials() {
    if (!phone.trim() || !password) {
      notifyWarning(SCOPE, "请输入手机号和密码");
      return;
    }
    setLoading(true);
    try {
      const image = await fetchCaptcha();
      if (!image) return;
      setCaptcha(image);
      setCode("");
      setStep("captcha");
      requestAnimationFrame(() => codeInputRef.current?.focus());
    } catch (e: unknown) {
      notifyError(SCOPE, "网络错误，请重试", describeError(e));
    } finally {
      setLoading(false);
    }
  }

  async function refreshCaptcha() {
    if (loading) return;
    setLoading(true);
    try {
      const image = await fetchCaptcha();
      if (!image) return;
      setCaptcha(image);
      setCode("");
    } catch (e: unknown) {
      notifyError(SCOPE, "网络错误，请重试", describeError(e));
    } finally {
      setLoading(false);
    }
  }

  async function submitCode(value: string) {
    if (loading || !CODE_PATTERN.test(value)) return;
    setLoading(true);
    try {
      const { ok, status, data } = await postLogin({
        phone: phone.trim(),
        password,
        code: value,
      });

      if (ok && data.access_token && data.mac_key) {
        login({ access_token: data.access_token, mac_key: data.mac_key });
        notifySuccess(SCOPE, "登录成功");
        router.replace(redirect);
        return;
      }

      const message = data.error || "登录失败，请稍后重试";

      if (data.need_captcha && data.captcha) {
        // Wrong / expired captcha: show a new one and let the user retry.
        setCaptcha(data.captcha);
        setCode("");
        notifyWarning(SCOPE, message);
        requestAnimationFrame(() => codeInputRef.current?.focus());
        return;
      }

      if (data.retry === "credentials") {
        setStep("credentials");
      }
      notifyError(SCOPE, message, `HTTP ${status}`);
    } catch (e: unknown) {
      notifyError(SCOPE, "网络错误，请重试", describeError(e));
    } finally {
      setLoading(false);
    }
  }

  function handleCodeChange(value: string) {
    const cleaned = value.replace(/[^a-zA-Z0-9]/g, "").slice(0, 4);
    setCode(cleaned);
    if (cleaned.length === 4) void submitCode(cleaned);
  }

  return (
    <div className="w-full max-w-sm rounded-xl border border-border bg-background p-6 shadow-sm">
      <div className="mb-6 flex items-center gap-3">
        <BookOpenIcon className="size-8" />
        <div>
          <h1 className="text-lg font-semibold">登录智慧教育平台</h1>
          <p className="text-sm text-muted-foreground">登录后即可下载教材</p>
        </div>
      </div>

      {step === "credentials" ? (
        <div className="space-y-3">
          <Input
            className="h-11 sm:h-9"
            autoComplete="tel"
            placeholder="手机号"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <Input
            className="h-11 sm:h-9"
            type="password"
            autoComplete="current-password"
            placeholder="密码"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleCredentials()}
          />
          <div className="flex gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => router.push("/")}
              className="h-11 flex-1 sm:h-9"
            >
              <ArrowLeftIcon data-icon="inline-start" />
              返回
            </Button>
            <Button onClick={handleCredentials} disabled={loading} className="h-11 flex-1 sm:h-9">
              {loading ? "获取验证码…" : "下一步"}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={captcha}
              alt="验证码"
              title="点击刷新验证码"
              onClick={refreshCaptcha}
              className="h-12 w-32 shrink-0 cursor-pointer rounded border bg-white object-contain"
            />
            <Input
              ref={codeInputRef}
              className="h-11 sm:h-9"
              inputMode="text"
              placeholder="请输入验证码"
              value={code}
              maxLength={4}
              autoComplete="off"
              onChange={(e) => handleCodeChange(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submitCode(code)}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            看不清？点击图片可刷新验证码
          </p>
          <div className="flex gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => {
                setStep("credentials");
                setCode("");
              }}
              disabled={loading}
              className="h-11 flex-1 sm:h-9"
            >
              返回
            </Button>
            <Button
              onClick={() => submitCode(code)}
              disabled={loading || code.length !== 4}
              className="h-11 flex-1 sm:h-9"
            >
              {loading ? "登录中…" : "登录"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="flex flex-1 items-center justify-center bg-muted/30 p-4">
      <Suspense
        fallback={
          <div className="w-full max-w-sm rounded-xl border bg-background p-6 shadow-sm">
            <div className="mb-6 flex items-center gap-3">
              <Skeleton className="size-8 rounded-md" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-32" />
              </div>
            </div>
            <div className="space-y-3">
              <Skeleton className="h-11 w-full rounded-lg" />
              <Skeleton className="h-11 w-full rounded-lg" />
              <div className="flex gap-2 pt-2">
                <Skeleton className="h-11 flex-1 rounded-lg" />
                <Skeleton className="h-11 flex-1 rounded-lg" />
              </div>
            </div>
          </div>
        }
      >
        <LoginCard />
      </Suspense>
    </div>
  );
}
