"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { notifyError, notifySuccess, notifyWarning } from "@/lib/notify";
import { describeError } from "@/lib/log";

interface LoginDialogProps {
  onClose: () => void;
  onSuccess: (credential: { access_token: string; mac_key: string }) => void;
}

type Step = "credentials" | "captcha";

const SCOPE = "login";
const CODE_PATTERN = /^[a-zA-Z0-9]{4}$/;

interface LoginResponse {
  error?: string;
  captcha?: string;
  need_captcha?: boolean;
  retry?: "credentials" | "captcha";
  access_token?: string;
  mac_key?: string;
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
 * All failures are reported as short toasts (the app alert layer) plus a
 * console entry — never as raw upstream text inside the dialog.
 */
export function LoginDialog({ onClose, onSuccess }: LoginDialogProps) {
  const [step, setStep] = useState<Step>("credentials");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [captcha, setCaptcha] = useState("");
  const [loading, setLoading] = useState(false);
  const codeInputRef = useRef<HTMLInputElement>(null);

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
        onSuccess({ access_token: data.access_token, mac_key: data.mac_key });
        notifySuccess(SCOPE, "登录成功");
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white dark:bg-zinc-900 rounded-xl p-6 w-full max-w-sm shadow-xl">
        <h2 className="text-lg font-semibold mb-4">登录智慧教育平台</h2>

        {step === "credentials" ? (
          <div className="space-y-3">
            <Input
              placeholder="手机号"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <Input
              type="password"
              placeholder="密码"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCredentials()}
            />
            <div className="flex gap-2 pt-2">
              <Button variant="outline" onClick={onClose} className="flex-1">
                取消
              </Button>
              <Button onClick={handleCredentials} disabled={loading} className="flex-1">
                {loading ? "获取验证码..." : "下一步"}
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
                className="flex-1"
              >
                返回
              </Button>
              <Button
                onClick={() => submitCode(code)}
                disabled={loading || code.length !== 4}
                className="flex-1"
              >
                {loading ? "登录中..." : "登录"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
