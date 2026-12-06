import { useState } from "react";
import ConfirmModal from "./ConfirmModal";
import AxiosInstance from "../services/http";
import axios from "axios";

export default function DeleteRequestButton({ truckCode, requestUrl, requested }: { truckCode?: string | null; requestUrl: string; requested: boolean }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await AxiosInstance.post(requestUrl);
      setSent(true);
      setOpen(false);
    } catch (err) {
      setError(axios.isAxiosError(err) ? err.response?.data?.message || "ไม่สามารถส่งคำขอได้" : "ไม่สามารถส่งคำขอได้");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={requested || sent}
        className="rounded-lg border border-rose-300 bg-rose-200 px-3 py-1.5 text-sm font-semibold text-rose-800 transition-colors hover:bg-rose-300 active:bg-rose-400 disabled:opacity-50"
      >
        {requested || sent ? "แจ้งลบแล้ว" : "แจ้งลบใบรถ"}
      </button>
      <ConfirmModal
        open={open}
        title="แจ้งขอลบใบรถ"
        description={`ใบรถ ${truckCode || "-"}`}
        confirmLabel={saving ? "กำลังส่ง..." : "ส่งคำขอ"}
        disabled={saving}
        animateOnOpen
        onCancel={() => { setOpen(false); setError(""); }}
        onConfirm={() => void submit()}
      >
        {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
      </ConfirmModal>
    </>
  );
}
