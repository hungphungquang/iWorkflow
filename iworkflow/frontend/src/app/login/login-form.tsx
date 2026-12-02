"use client";

import { useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { AlertCircle, Loader2, Lock, ShieldCheck } from "lucide-react";
import { inputClass } from "@/components/ui";

const MESSAGES: Record<string, string> = {
  invalid: "Tên đăng nhập hoặc mật khẩu không đúng.",
  disabled: "Tài khoản đã bị vô hiệu hóa trên AD. Liên hệ IT.",
  unavailable: "Không kết nối được máy chủ xác thực (AD). Vui lòng thử lại sau.",
  config: "Máy chủ chưa được cấu hình đăng nhập. Liên hệ quản trị hệ thống.",
};

export function LoginForm() {
  const next = useSearchParams().get("next") ?? "/";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: form.get("username"), password: form.get("password"), next }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; next?: string; error?: string; remaining?: number; minutes?: number };
      if (res.ok && data.ok) {
        window.location.assign(data.next ?? "/");
        return;
      }
      if (data.error === "locked") setError(`Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau ${data.minutes ?? 15} phút.`);
      else if (data.error === "invalid" && typeof data.remaining === "number" && data.remaining <= 2)
        setError(`${MESSAGES.invalid} Còn ${data.remaining} lần thử trước khi bị khóa tạm thời.`);
      else setError(MESSAGES[data.error ?? ""] ?? MESSAGES.unavailable);
    } catch {
      setError(MESSAGES.unavailable);
    }
    setBusy(false);
  }

  return (
    <form className="space-y-4" onSubmit={submit}>
      <label className="block space-y-1.5">
        <span className="text-xs font-medium text-slate-600">Tên đăng nhập</span>
        <input name="username" className={inputClass} placeholder="vd. nguyenvana" autoComplete="username" autoFocus required disabled={busy} />
      </label>
      <label className="block space-y-1.5">
        <span className="text-xs font-medium text-slate-600">Mật khẩu</span>
        <input name="password" className={inputClass} type="password" placeholder="••••••••" autoComplete="current-password" required disabled={busy} />
      </label>
      {error && (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          <AlertCircle className="mt-px h-4 w-4 shrink-0" aria-hidden /> {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Lock className="h-4 w-4" aria-hidden />}
        {busy ? "Đang xác thực…" : "Đăng nhập"}
      </button>
      <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden /> Xác thực qua LDAPS với AD công ty · mật khẩu không được lưu
      </p>
    </form>
  );
}
