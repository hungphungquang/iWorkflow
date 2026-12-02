import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Đăng nhập · iWorkflow" };

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f5f7fa] p-4">
      <div className="w-full max-w-sm">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mb-7 flex flex-col items-center gap-2 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-lg font-bold text-white">iW</span>
            <h1 className="text-lg font-semibold text-slate-900">Đăng nhập iWorkflow</h1>
            <p className="text-xs text-slate-500">Dùng tài khoản Windows (AD) của công ty</p>
          </div>
          <Suspense fallback={<div className="h-56" />}>
            <LoginForm />
          </Suspense>
        </div>
        <p className="mt-4 text-center text-[11px] text-slate-400">Bridgestone Tire Manufacturing Vietnam · iWorkflow 2.0</p>
      </div>
    </div>
  );
}
