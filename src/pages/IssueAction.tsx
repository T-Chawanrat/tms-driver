import { ChevronLeft } from "lucide-react";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import ConfirmModal from "../components/ConfirmModal";
import AxiosInstance from "../services/http";
import type { IssueDraft } from "./IssueReason";

export default function IssueAction({ action }: { action: "return" | "reschedule" }) {
  const navigate = useNavigate();
  const state = useLocation().state as {
    deliveryIssueDraft?: IssueDraft;
    reason?: { reason_send_problem_id: number; reason_send_problem_detail: string };
  } | null;
  const draft = state?.deliveryIssueDraft;
  const reason = state?.reason;
  const [selected, setSelected] = useState<string[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const key = (s: { serialId: string; serialNo: string }) => JSON.stringify([s.serialId, s.serialNo]);
  const chosenSerials = action === "return" ? draft?.serials || [] : (draft?.serials || []).filter((s) => selected.includes(key(s)));
  const submit = async () => {
    if (!draft || saving || !chosenSerials.length || !reason) return;
    setSaving(true);
    setError("");
    const serials = chosenSerials.map((s) => ({ serial_id: s.serialId, serial_no: s.serialNo }));
    try {
      const actionLabel = action === "return" ? "ส่งคืนต้นทาง" : "เลื่อนส่ง";
      const { data } = await AxiosInstance.post<{ data?: { delivery_issue_id?: number } }>("/driver/delivery-issues", {
        receive_business_id: draft.receiveBusinessId,
        receive_walkin_id: draft.receiveWalkinId,
        reason_send_problem_id: reason.reason_send_problem_id,
        issue_type: actionLabel,
        message_text: `${actionLabel}: ${reason.reason_send_problem_detail}`,
        serials,
      });
      if (!data.data?.delivery_issue_id) throw new Error("ไม่สามารถบันทึกการแจ้งปัญหาได้");
      navigate(`/issues/${data.data.delivery_issue_id}`, { replace: true });
    } catch (e: any) {
      setError(e?.response?.data?.message || "ไม่สามารถยืนยันผลได้ กรุณาตรวจสอบรายการก่อนทำซ้ำ");
    } finally {
      setSaving(false);
    }
  };
  if (!draft || !reason) return <p className="m-4 rounded-xl bg-white p-4 text-center">กรุณาเลือกบิลและสาเหตุจากหน้าแจ้งปัญหา</p>;
  const serials = draft.serials || [];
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
        <b className="text-center">{action === "return" ? "ส่งคืนต้นทาง" : "เลื่อนส่ง"}</b>
        <span />
      </header>
      <main className="mx-auto max-w-xl px-4 pt-5">
        <div className="rounded-2xl bg-gradient-to-br from-blue-700 to-blue-600 p-5 font-bold text-white">{draft.receiveCode}</div>
        {
          <>
            <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-sm text-slate-500">สาเหตุ</p>
              <p className="mt-1 font-semibold text-slate-800">{reason.reason_send_problem_detail}</p>
            </div>
            {action === "return" ? (
              <div className="mt-4 rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm text-orange-800">
                ส่งคืนทั้งบิล จำนวน {serials.length} กล่องที่รอดำเนินการ
              </div>
            ) : (
              <>
                <div className="mt-4 flex items-center justify-between">
                  <p className="font-semibold text-slate-700">
                    เลือก SN ({selected.length}/{serials.length})
                  </p>
                  <button
                    type="button"
                    className="font-bold text-blue-600"
                    onClick={() => setSelected(selected.length === serials.length ? [] : serials.map(key))}
                  >
                    เลือกทั้งหมด
                  </button>
                </div>
                <div className="mt-3 grid gap-2">
                  {serials.map((s) => (
                    <label key={key(s)} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                      <input
                        type="checkbox"
                        checked={selected.includes(key(s))}
                        onChange={() => setSelected((items) => (items.includes(key(s)) ? items.filter((x) => x !== key(s)) : [...items, key(s)]))}
                        className="h-4 w-4 accent-orange-600"
                      />
                      <code className="break-all font-semibold text-slate-700">{s.serialNo}</code>
                    </label>
                  ))}
                </div>
              </>
            )}
            <button
              type="button"
              onClick={() => setConfirm(true)}
              disabled={!chosenSerials.length || !reason || saving}
              className="mt-4 h-12 w-full rounded-xl bg-orange-600 font-bold text-white disabled:opacity-50"
            >
              {saving ? "กำลังบันทึก..." : action === "return" ? "ยืนยันส่งคืนทั้งบิล" : `ยืนยัน ${chosenSerials.length} SN`}
            </button>
          </>
        }
        {error && (
          <p role="alert" className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">
            {error}
          </p>
        )}
      </main>
      <ConfirmModal
        open={confirm}
        title={action === "return" ? "ยืนยันส่งคืนต้นทาง" : "ยืนยันแจ้งส่งไม่สำเร็จ"}
        confirmClassName="bg-orange-600 text-white"
        disabled={saving}
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          void submit();
        }}
      >
        <p className="mt-2 text-sm text-slate-600">สาเหตุ: {reason?.reason_send_problem_detail}</p>
        <p className={`mt-2 text-sm ${action === "return" ? "font-semibold text-orange-700" : "text-slate-600"}`}>
          จำนวน {chosenSerials.length} SN {action === "return" ? "นำสินค้ากลับเข้าคลังเพื่อส่งคืนต้นทาง" : "นำสินค้ากลับเข้าคลังเพื่อรอส่งใหม่"}
        </p>
      </ConfirmModal>
    </section>
  );
}
