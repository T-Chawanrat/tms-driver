import { useEffect, useRef, useState, type PointerEvent } from "react";
import { X } from "lucide-react";

type Props = {
  imageUrl: string;
  region?: File | null;
  allowImageSelection?: boolean;
  onClose: () => void;
  onRetryCamera: () => void;
  onApply: (value: string) => void;
};

type Point = { x: number; y: number };

export default function MileageOcr({ imageUrl, region, allowImageSelection = false, onClose, onRetryCamera, onApply }: Props) {
  const [reading, setReading] = useState(true);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [selectedRegion, setSelectedRegion] = useState<File | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [start, setStart] = useState<Point | null>(null);
  const [end, setEnd] = useState<Point | null>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const startRef = useRef<Point | null>(null);
  const activeRegion = selectedRegion || region;

  useEffect(() => {
    let cancelled = false;
    let worker: Awaited<ReturnType<typeof import("tesseract.js").createWorker>> | undefined;

    const read = async () => {
      setReading(true);
      setResult("");
      setError("");
      try {
        const { createWorker, PSM } = await import("tesseract.js");
        if (cancelled) return;
        worker = await createWorker("eng");
        if (cancelled) return;
        await worker.setParameters(activeRegion
          ? { tessedit_char_whitelist: "0123456789,.", tessedit_pageseg_mode: PSM.SINGLE_LINE }
          : { tessedit_pageseg_mode: PSM.SPARSE_TEXT });
        const { data } = await worker.recognize(activeRegion || imageUrl);
        if (cancelled) return;

        const raw = data.text.trim();
        // Whole dashboards contain unrelated numbers; only accept an unambiguous ODO-labelled value.
        const matches = activeRegion
          ? (/^\d[\d,]*$/.test(raw) ? [raw] : [])
          : Array.from(raw.matchAll(/\bODO(?:METER)?\s*[:#-]?\s*(\d[\d,]*)(?![\d.,])/gi), (match) => match[1]);
        const values = [...new Set(matches.map((value) => value.replace(/,/g, "")))];
        if (values.length !== 1 || Number(values[0]) > 4294967295) {
          setError(allowImageSelection
            ? "อ่านเลขไมล์ไม่ชัด กรุณาลากกรอบบนรูป หรือกรอกเลขเอง"
            : "อ่านเลขไมล์ไม่ชัด กรุณาถ่ายอีกครั้งและลากกรอบบนหน้ากล้อง หรือกรอกเลขเอง");
          return;
        }
        setResult(values[0]);
      } catch {
        if (!cancelled) setError("ไม่สามารถอ่านรูปได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่ หรือกรอกเลขเอง");
      } finally {
        if (worker) await worker.terminate();
        if (!cancelled) setReading(false);
      }
    };

    void read();
    return () => { cancelled = true; };
  }, [imageUrl, activeRegion, allowImageSelection]);

  const getPoint = (event: PointerEvent<HTMLDivElement>): Point | null => {
    const rect = imageRef.current?.getBoundingClientRect();
    if (!rect?.width || !rect.height) return null;
    return {
      x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
    };
  };

  const readSelectedRegion = () => {
    const image = imageRef.current;
    if (!image || !start || !end) return;
    const width = Math.abs(end.x - start.x);
    const height = Math.abs(end.y - start.y);
    if (width < 0.02 || height < 0.02) {
      setError("กรุณาลากกรอบครอบเลขไมล์ให้ชัดเจน");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * image.naturalWidth));
    canvas.height = Math.max(1, Math.round(height * image.naturalHeight));
    const context = canvas.getContext("2d");
    if (!context) return setError("ไม่สามารถเตรียมรูปเลขไมล์ได้ กรุณาลองใหม่");
    context.drawImage(image, Math.min(start.x, end.x) * image.naturalWidth, Math.min(start.y, end.y) * image.naturalHeight, width * image.naturalWidth, height * image.naturalHeight, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) return setError("ไม่สามารถเตรียมรูปเลขไมล์ได้ กรุณาลองใหม่");
      setSelecting(false);
      setSelectedRegion(new File([blob], "mileage-region.jpg", { type: "image/jpeg" }));
    }, "image/jpeg", 0.95);
  };

  const box = start && end ? {
    left: Math.min(start.x, end.x) * 100,
    top: Math.min(start.y, end.y) * 100,
    width: Math.abs(end.x - start.x) * 100,
    height: Math.abs(end.y - start.y) * 100,
  } : null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 p-4" role="dialog" aria-modal="true" aria-label="อ่านเลขไมล์จากรูป">
      <div className="w-full max-w-lg rounded-2xl bg-white p-4 shadow-xl">
        <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-bold text-slate-900">อ่านเลขไมล์จากรูป</h2><button type="button" onClick={onClose} aria-label="ปิด" className="rounded-full p-2 text-slate-500"><X size={20} /></button></div>
        {selecting && <p className="mt-2 text-sm text-slate-600">ลากกรอบครอบเฉพาะเลขไมล์สะสม ไม่รวมเลข Trip หรือเวลา</p>}
        <div
          className={`relative mx-auto mt-3 w-fit max-w-full overflow-hidden rounded-xl ${selecting ? "touch-none select-none" : ""}`}
          onPointerDown={(event) => {
            if (!selecting) return;
            const point = getPoint(event);
            if (!point) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            startRef.current = point;
            setStart(point);
            setEnd(point);
            setError("");
          }}
          onPointerMove={(event) => { if (startRef.current) setEnd(getPoint(event)); }}
          onPointerUp={(event) => { if (startRef.current) setEnd(getPoint(event)); startRef.current = null; }}
          onPointerCancel={() => { startRef.current = null; }}
        >
          <img ref={imageRef} src={imageUrl} alt="รูปหน้าปัด" draggable={false} className="block h-auto max-h-[45vh] max-w-full w-auto" />
          {selecting && box && <div className="pointer-events-none absolute border-2 border-blue-500 bg-blue-400/20" style={{ left: `${box.left}%`, top: `${box.top}%`, width: `${box.width}%`, height: `${box.height}%` }} />}
        </div>
        {reading && <p className="mt-3 text-sm text-slate-600">กำลังอ่านเลขไมล์...</p>}
        {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {result && <div className="mt-3 rounded-xl bg-blue-50 p-3"><p className="text-sm text-blue-800">ระบบอ่านได้ กรุณาเทียบกับรูปก่อนใช้</p><p className="text-xl font-bold text-blue-900">{result} กม.</p></div>}
        {!reading && (selecting ? (
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={() => setSelecting(false)} className="h-11 flex-1 rounded-xl border border-slate-200 font-bold text-slate-600">ยกเลิก</button>
            <button type="button" onClick={readSelectedRegion} disabled={!start || !end} className="h-11 flex-1 rounded-xl bg-blue-600 font-bold text-white disabled:opacity-40">อ่านเลขในกรอบ</button>
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap gap-2">
            {allowImageSelection && <button type="button" onClick={() => { setStart(null); setEnd(null); setResult(""); setError(""); setSelecting(true); }} className="h-11 flex-1 rounded-xl border border-blue-200 px-2 text-sm font-bold text-blue-700">ลากกรอบบนรูป</button>}
            <button type="button" onClick={onRetryCamera} className="h-11 flex-1 rounded-xl border border-blue-200 px-2 text-sm font-bold text-blue-700">ถ่ายและลากกรอบ</button>
            <button type="button" onClick={() => onApply(result)} disabled={!result} className="h-11 flex-1 rounded-xl bg-blue-600 px-2 text-sm font-bold text-white disabled:opacity-40">ใช้เลขนี้</button>
          </div>
        ))}
        <p className="mt-2 text-xs text-slate-500">ครั้งแรกต้องใช้อินเทอร์เน็ตโหลดตัวอ่าน กรุณาตรวจสอบเลขก่อนบันทึก</p>
      </div>
    </div>
  );
}
