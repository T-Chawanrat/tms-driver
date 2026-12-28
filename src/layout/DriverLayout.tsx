import { useEffect, useState, type ReactNode } from "react";
import { Box, ChevronLeft, House, Menu, TriangleAlert, Truck } from "lucide-react";
import type { DriverScreen, Navigate } from "../types/driver";

type DriverLayoutProps = { children: ReactNode; go: Navigate; onBack: () => void; screen: DriverScreen };

function pageTitle(screen: DriverScreen) {
  if (screen === "HOME") return "TMS Driver";
  if (screen === "JOBS") return "งานของฉัน";
  if (screen === "PICKUP_JOBS") return "งานเข้ารับ";
  if (screen === "DELIVERIES") return "ส่งของ";
  if (screen === "CLOSE") return "ปิดบรรทุกและออกนำจ่าย";
  if (screen === "RECIPIENT_CLOSE") return "ปิดงานจัดส่ง";
  if (screen === "RETURN_WAREHOUSE") return "คืนสินค้าเข้าคลัง";
  if (screen === "MENU") return "เมนู";
  if (screen === "PROFILE") return "ข้อมูลผู้ขับ";
  if (screen === "JOB_HISTORY") return "ประวัติงาน";
  if (screen === "CONTACT") return "ติดต่อผู้ดูแล";
  if (screen === "MILEAGE_OPEN") return "เปิดไมล์";
  if (screen === "MILEAGE_CLOSE") return "ปิดไมล์";
  return "ใบรถกระจาย";
}

export default function DriverLayout({ children, go, onBack, screen }: DriverLayoutProps) {
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => setKeyboardOpen(window.innerHeight - viewport.height > 150 && document.activeElement instanceof HTMLElement && document.activeElement.matches("input, textarea, [contenteditable='true']"));
    viewport.addEventListener("resize", update);
    document.addEventListener("focusin", update);
    document.addEventListener("focusout", update);
    return () => {
      viewport.removeEventListener("resize", update);
      document.removeEventListener("focusin", update);
      document.removeEventListener("focusout", update);
    };
  }, []);
  const showTopbar = screen !== "DELIVERY_SCAN" && screen !== "ISSUES";
  const isTaskScreen = ["JOBS", "PICKUP_JOBS", "DELIVERY_CREATE", "DELIVERY_SCAN"].includes(screen);
  const isDeliveryScreen = ["DELIVERIES", "RECIPIENT_CLOSE", "RETURN_WAREHOUSE"].includes(screen);
  const isIssueScreen = screen === "ISSUES";

  return (
    <main className="driver-layout relative min-h-dvh w-full bg-slate-50">
      {showTopbar && (
        <header className="driver-header sticky top-0 z-40 grid grid-cols-[38px_1fr_38px] items-center border-b border-slate-200 bg-white">
          {screen === "HOME" ? (
            <span className="h-9 w-9" />
          ) : (
            <button
              className="grid h-9 w-9 place-items-center rounded-full bg-blue-50 text-blue-600 active:bg-blue-100"
              type="button"
              onClick={onBack}
              aria-label="ย้อนกลับ"
            >
              <ChevronLeft size={24} strokeWidth={3} />
            </button>
          )}
          <b className="text-center font-bold text-slate-900">{pageTitle(screen)}</b>
          <span className="h-9 w-9" />
        </header>
      )}
      <div className="driver-content mx-auto w-full">{children}</div>
      {!keyboardOpen && <nav className="driver-nav fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white pt-1.5 shadow-[0_-3px_14px_rgb(15_23_42_/_0.06)]">
        <button
          className={`grid content-center justify-items-center gap-1 font-semibold ${screen === "HOME" ? "text-blue-600" : "text-slate-500"}`}
          onClick={() => go("HOME")}
        >
          <House size={30} />
          <span>หน้าหลัก</span>
        </button>
        <button
          className={`grid content-center justify-items-center gap-1 font-semibold ${isTaskScreen ? "text-blue-600" : "text-slate-500"}`}
          onClick={() => go("JOBS")}
        >
          <Box size={30} />
          <span>รับงาน</span>
        </button>
        <button
          className={`grid content-center justify-items-center gap-1 font-semibold ${isDeliveryScreen ? "text-blue-600" : "text-slate-500"}`}
          onClick={() => go("DELIVERIES")}
        >
          <Truck size={30} />
          <span>ส่งของ</span>
        </button>
        <button
          type="button"
          onClick={() => go("ISSUES")}
          className={`grid content-center justify-items-center gap-1 font-semibold ${isIssueScreen ? "text-blue-600" : "text-slate-500"}`}
        >
          <TriangleAlert size={30} />
          <span>ปัญหา</span>
        </button>
        <button
          className={`grid content-center justify-items-center gap-1 font-semibold ${["MENU", "PROFILE", "JOB_HISTORY", "CONTACT"].includes(screen) ? "text-blue-600" : "text-slate-500"}`}
          type="button"
          onClick={() => go("MENU")}
          aria-label="เมนู"
        >
          <Menu size={30} />
          <span>เมนู</span>
        </button>
      </nav>}
    </main>
  );
}
