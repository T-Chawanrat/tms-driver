import { ChevronLeft, ChevronRight, CircleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import AxiosInstance from "../services/http";
import type { IssueDraft } from "./IssueReason";

type Reason = { reason_send_problem_id: number; reason_send_problem_detail: string };

export default function IssueActionReason({ action }: { action: "return" | "reschedule" }) {
  const navigate = useNavigate();
  const draft = (useLocation().state as { deliveryIssueDraft?: IssueDraft } | null)?.deliveryIssueDraft;
  const [reasons, setReasons] = useState<Reason[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void AxiosInstance.get<{ data?: Reason[] }>("/driver/delivery-issues/reasons")
      .then(({ data }) => {
        if (active) setReasons(data.data || []);
      })
      .catch(() => {
        if (active) setError("ไม่สามารถโหลดสาเหตุได้ กรุณากลับไปลองใหม่");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  if (!draft) return <p className="m-4 rounded-xl bg-white p-4 text-center text-slate-600">กรุณาเลือกบิลจากหน้าส่งของ</p>;
  return (
    <section className="min-h-[calc(100dvh-72px)] bg-slate-50 pb-6">
      <header className="grid h-[58px] grid-cols-[38px_1fr_38px] items-center border-b border-slate-200 bg-white px-3.5">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="ย้อนกลับ"
          className="grid h-9 w-9 place-items-center rounded-full bg-blue-50 text-blue-600"
        >
          <ChevronLeft size={24} />
        </button>
        <b className="text-center text-slate-900">เลือกสาเหตุ{action === "return" ? "ส่งคืน" : "เลื่อนส่ง"}</b>
        <span />
      </header>
      <main className="mx-auto max-w-xl px-4 pt-5">
        <div className="rounded-2xl bg-gradient-to-br from-blue-700 to-blue-600 p-5 font-bold text-white shadow-lg shadow-blue-600/20">
          {draft.receiveCode}
        </div>
        <p className="px-1 pb-2 pt-5 text-sm font-semibold text-slate-600">เลือกสาเหตุที่ตรงกับปัญหาของบิลนี้</p>
        {loading && <p className="rounded-xl bg-white p-4 text-center text-sm text-slate-500">กำลังโหลดสาเหตุ...</p>}
        {error && (
          <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">
            {error}
          </p>
        )}
        {!loading && !error && !reasons.length && <p className="rounded-xl bg-white p-4 text-center text-sm text-slate-500">ยังไม่มีรายการสาเหตุ</p>}
        <div className="grid gap-2">
          {reasons.map((reason) => (
            <button
              key={reason.reason_send_problem_id}
              type="button"
              onClick={() => navigate(`/issues/${action}/confirm`, { state: { deliveryIssueDraft: draft, reason } })}
              className="flex min-h-14 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-left shadow-sm active:bg-blue-50"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-orange-50 text-orange-600">
                <CircleAlert size={19} />
              </span>
              <span className="flex-1 text-sm font-semibold text-slate-800">{reason.reason_send_problem_detail}</span>
              <ChevronRight size={20} className="text-slate-300" />
            </button>
          ))}
        </div>
      </main>
    </section>
  );
}
