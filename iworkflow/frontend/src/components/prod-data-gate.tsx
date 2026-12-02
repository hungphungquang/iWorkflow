"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { Loader2, RotateCcw } from "lucide-react";
import { useMessages, type Locale } from "@/lib/i18n";
import { loadProdSnapshot, READ_ONLY, useProdStatus } from "@/lib/store";

const vi = {
  reload: "Tải lại",
  error: "Không nạp được dữ liệu từ iw_prod",
  errorHint: "Kiểm tra kết nối VPN/LAN tới máy chủ CSDL và mật khẩu trong pgpass.conf hoặc IW_DB_PASSWORD.",
  loading: "Đang nạp hồ sơ 4M từ iw_prod…",
};
const M = {
  vi,
  en: {
    reload: "Reload",
    error: "Could not load data from iw_prod",
    errorHint: "Check the VPN/LAN connection to the database server and the password in pgpass.conf or IW_DB_PASSWORD.",
    loading: "Loading 4M cases from iw_prod…",
  },
} satisfies Record<Locale, typeof vi>;

/** In iw_prod read-only mode: loads the snapshot once and holds the page until the real data is in. */
export function ProdDataGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const loadsOwnData = pathname.startsWith("/working-standard") || pathname.startsWith("/operational-request") || pathname.startsWith("/uniform-request") || pathname.startsWith("/laptop-takeout");
  const status = useProdStatus();
  const t = useMessages(M);

  useEffect(() => {
    void loadProdSnapshot();
  }, []);

  if (!READ_ONLY || loadsOwnData) return <>{children}</>;

  // Children stay mounted (hidden) while loading so the route segment is always rendered.
  return (
    <>
      {status.state === "error" ? (
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p className="font-semibold">{t.error}</p>
          <p className="mt-1 font-mono text-xs">{status.error}</p>
          <p className="mt-2 text-xs">{t.errorHint}</p>
          <button
            type="button"
            onClick={() => void loadProdSnapshot(true)}
            className="mt-3 inline-flex items-center gap-1 rounded border border-red-300 bg-white px-2 py-0.5 text-xs hover:bg-red-100"
          >
            <RotateCcw className="h-3 w-3" /> {t.reload}
          </button>
        </div>
      ) : (
        status.state !== "ready" && (
          <div className="flex items-center gap-2 p-8 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> {t.loading}
          </div>
        )
      )}
      <div hidden={status.state !== "ready"}>{children}</div>
    </>
  );
}
