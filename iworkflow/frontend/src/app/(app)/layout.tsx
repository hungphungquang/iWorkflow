import { Suspense } from "react";
import { Sidebar } from "@/components/sidebar";
import { Topbar } from "@/components/topbar";
import { ProdDataGate } from "@/components/prod-data-gate";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex h-screen bg-[#f5f7fa]">
      {/* usePathname suspends on routes with request-time params (e.g. /4m/cases/[code]) under cacheComponents. */}
      <Suspense fallback={<aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white md:block" />}>
        <Sidebar />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="flex-1 overflow-y-auto px-4 py-6 md:px-7">
          <Suspense fallback={<p className="text-sm text-slate-500">Đang tải...</p>}>
            <ProdDataGate>{children}</ProdDataGate>
          </Suspense>
        </main>
      </div>
    </div>
  );
}
