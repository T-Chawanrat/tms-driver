import { CalendarClock, ChevronLeft, ChevronRight, MessageCircle } from "lucide-react";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import AxiosInstance from "../services/http";

export type IssueDraft = {
  receiveCode: string;
  receiveBusinessId: number | null;
  receiveWalkinId: number | null;
  serials?: { serialId: string; serialNo: string }[];
};

export default function IssueReason() {
  const navigate = useNavigate();
  const draft = (useLocation().state as { deliveryIssueDraft?: IssueDraft } | null)?.deliveryIssueDraft;
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState("");
  const openChat = async () => {
    if (!draft || opening) return;
    setOpening(true);
    setError("");
    try {
      const { data } = await AxiosInstance.post<{ data?: { delivery_issue_id?: number } }>("/driver/delivery-issues", {
        receive_business_id: draft.receiveBusinessId,
        receive_walkin_id: draft.receiveWalkinId,
        issue_type: "แจ้งปัญหาการจัดส่ง",
      });
      const id = Number(data.data?.delivery_issue_id);
      if (!id) throw new Error("ไม่สามารถเปิดแชทได้");
      navigate(`/issues/${id}`);
    } catch (e: any) {
      setError(e?.response?.data?.message || e.message || "ไม่สามารถเปิดแชทได้");
    } finally {
      setOpening(false);
    }
  };
  if (!draft) return <p className="m-4 rounded-xl bg-white p-4 text-center text-slate-600">กรุณาเลือกบิลจากหน้าส่งของก่อนแจ้งปัญหา</p>;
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
        <b className="text-center text-[17px] text-slate-900">แจ้งปัญหา</b>
        <span />
      </header>
      <main className="mx-auto max-w-xl px-4 pt-5">
        <div className="rounded-2xl bg-gradient-to-br from-blue-700 to-blue-600 p-5 font-bold text-white shadow-lg shadow-blue-600/20">
          {draft.receiveCode}
        </div>
        <p className="px-1 pb-2 pt-5 text-sm font-semibold text-slate-600">เลือกวิธีจัดการ</p>
        <div className="grid gap-3">
          {[
            {
              id: "reschedule",
              title: "เลื่อนส่ง",
              detail: "เลือก SN เพื่อนำกลับเข้าคลังและส่งใหม่",
              Icon: CalendarClock,
              color: "bg-blue-50 text-blue-600",
            },
            {
              id: "chat",
              title: "แชทกับผู้ดูแล",
              detail: "ส่งข้อความแจ้งข้อมูลหรือสาเหตุ",
              Icon: MessageCircle,
              color: "bg-emerald-50 text-emerald-600",
            },
          ].map(({ id, title, detail, Icon, color }) => (
            <button
              key={id}
              type="button"
              disabled={opening || (id !== "chat" && !draft.serials?.length)}
              onClick={() => (id === "chat" ? void openChat() : navigate(`/issues/${id}`, { state: { deliveryIssueDraft: draft } }))}
              className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm disabled:opacity-50"
            >
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${color}`}>
                <Icon size={22} />
              </span>
              <span className="flex-1">
                <span className="block font-bold text-slate-900">{title}</span>
                <span className="mt-1 block text-sm text-slate-500">{detail}</span>
              </span>
              <ChevronRight size={20} className="text-slate-400" />
            </button>
          ))}
        </div>
        {error && (
          <p role="alert" className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">
            {error}
          </p>
        )}
      </main>
    </section>
  );
}
