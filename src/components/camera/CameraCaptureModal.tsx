import { AlertTriangle, X } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { openCamera } from "../../utils/scanner";

type CameraCaptureModalProps = {
  open: boolean;
  title: string;
  guide?: string;
  hideCaptureHint?: boolean;
  guideFrame?: boolean;
  fileName: string;
  onClose: () => void;
  onCapture: (file: File) => void;
  selectRegion?: boolean;
  onCaptureRegion?: (image: File, region: File) => void;
};

type Point = { x: number; y: number };

export default function CameraCaptureModal({ open, title, guide, hideCaptureHint = false, guideFrame = false, fileName, onClose, onCapture, selectRegion = false, onCaptureRegion }: CameraCaptureModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const guideFrameRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const onCaptureRef = useRef(onCapture);
  const [error, setError] = useState("");
  const startRef = useRef<Point | null>(null);
  const [start, setStart] = useState<Point | null>(null);
  const [end, setEnd] = useState<Point | null>(null);

  onCloseRef.current = onClose;
  onCaptureRef.current = onCapture;

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    let stream: MediaStream | null = null;
    setError("");
    setStart(null);
    setEnd(null);

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("อุปกรณ์นี้ไม่รองรับการเปิดกล้องผ่านเบราว์เซอร์ กรุณาเปิดผ่าน HTTPS และอนุญาตสิทธิ์กล้อง");
        return;
      }

      try {
        const cameraStream = await openCamera("photo");
        if (cancelled) {
          cameraStream.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = cameraStream;
        if (!videoRef.current) return;
        videoRef.current.srcObject = cameraStream;
        await videoRef.current.play();
      } catch {
        if (!cancelled) setError("ไม่สามารถเปิดกล้องได้ กรุณาอนุญาตสิทธิ์กล้องแล้วลองใหม่");
      }
    };

    void start();
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [open]);

  const capture = () => {
    const video = videoRef.current;
    if (!video?.videoWidth || !video.videoHeight) {
      setError("กล้องยังไม่พร้อมถ่ายรูป กรุณาลองใหม่");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
    let regionCanvas: HTMLCanvasElement | null = null;
    if (selectRegion || (guideFrame && onCaptureRegion)) {
      if (!start || !end || Math.abs(start.x - end.x) < 0.02 || Math.abs(start.y - end.y) < 0.02) {
        if (selectRegion) {
          setError("กรุณาลากกรอบครอบเลขไมล์ก่อนถ่ายรูป");
          return;
        }
      }
      const viewport = video.getBoundingClientRect();
      const frame = guideFrameRef.current?.getBoundingClientRect();
      if (!selectRegion && !frame) {
        setError("ไม่พบกรอบเลขไมล์ กรุณาลองใหม่");
        return;
      }
      const scale = Math.max(viewport.width / video.videoWidth, viewport.height / video.videoHeight);
      const offsetX = (viewport.width - video.videoWidth * scale) / 2;
      const offsetY = (viewport.height - video.videoHeight * scale) / 2;
      const selectionLeft = selectRegion && start && end ? Math.min(start.x, end.x) * viewport.width : frame!.left - viewport.left;
      const selectionTop = selectRegion && start && end ? Math.min(start.y, end.y) * viewport.height : frame!.top - viewport.top;
      const selectionWidth = selectRegion && start && end ? Math.abs(end.x - start.x) * viewport.width : frame!.width;
      const selectionHeight = selectRegion && start && end ? Math.abs(end.y - start.y) * viewport.height : frame!.height;
      const left = (selectionLeft - offsetX) / scale;
      const top = (selectionTop - offsetY) / scale;
      const width = selectionWidth / scale;
      const height = selectionHeight / scale;
      regionCanvas = document.createElement("canvas");
      regionCanvas.width = Math.max(1, Math.round(width));
      regionCanvas.height = Math.max(1, Math.round(height));
      regionCanvas.getContext("2d")?.drawImage(canvas, left, top, width, height, 0, 0, regionCanvas.width, regionCanvas.height);
    }
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setError("ไม่สามารถบันทึกรูปได้ กรุณาลองใหม่");
          return;
        }
        const fullImage = new File([blob], fileName, { type: "image/jpeg" });
        if (regionCanvas && onCaptureRegion) {
          regionCanvas.toBlob((regionBlob) => {
            if (!regionBlob) return setError("ไม่สามารถเตรียมรูปเลขไมล์ได้ กรุณาลองใหม่");
            onCaptureRegion(fullImage, new File([regionBlob], "mileage-region.jpg", { type: "image/jpeg" }));
            onCloseRef.current();
          }, "image/jpeg", 0.95);
        } else {
          onCaptureRef.current(fullImage);
          onCloseRef.current();
        }
      },
      "image/jpeg",
      0.9,
    );
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] h-dvh overflow-hidden bg-slate-950 text-white" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute right-0 top-0 z-10 pr-[max(20px,env(safe-area-inset-right))] pt-[max(20px,env(safe-area-inset-top))]">
        <button type="button" onClick={onClose} aria-label="ปิดกล้อง" className="grid h-10 w-10 place-items-center rounded-full bg-slate-950/60 text-white">
          <X size={22} />
        </button>
      </div>
      <div className="absolute inset-0 overflow-hidden">
        <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
        {guideFrame && !selectRegion && !error && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-8">
            <div ref={guideFrameRef} className="h-24 w-full max-w-sm rounded-xl border-2 border-white shadow-[0_0_0_1px_rgba(15,23,42,0.35)]" />
          </div>
        )}
        {selectRegion && <div className="absolute inset-0 touch-none" onPointerDown={(event: PointerEvent<HTMLDivElement>) => { const rect = event.currentTarget.getBoundingClientRect(); const point = { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height }; event.currentTarget.setPointerCapture(event.pointerId); startRef.current = point; setStart(point); setEnd(point); setError(""); }} onPointerMove={(event: PointerEvent<HTMLDivElement>) => { if (!startRef.current) return; const rect = event.currentTarget.getBoundingClientRect(); setEnd({ x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)), y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)) }); }} onPointerUp={() => { startRef.current = null; }} onPointerCancel={() => { startRef.current = null; }}>{start && end && <div className="pointer-events-none absolute border-2 border-blue-400 bg-blue-400/20" style={{ left: `${Math.min(start.x, end.x) * 100}%`, top: `${Math.min(start.y, end.y) * 100}%`, width: `${Math.abs(end.x - start.x) * 100}%`, height: `${Math.abs(end.y - start.y) * 100}%` }} />}</div>}
        {guide && !error ? <p className="absolute inset-x-0 bottom-36 px-5 text-center text-sm font-semibold drop-shadow-md">{guide}</p> : null}
      </div>
      {error ? (
        <div className="absolute inset-0 grid place-content-center justify-items-center gap-4 p-8 text-center">
          <AlertTriangle size={28} className="text-amber-300" />
          <p className="max-w-xs leading-6 text-slate-200">{error}</p>
          <button type="button" onClick={onClose} className="rounded-xl bg-blue-600 px-5 py-3 text-[15px] font-bold">
            กลับ
          </button>
        </div>
      ) : null}
      {!error ? (
        <div className="absolute inset-x-0 bottom-0 grid place-items-center gap-3 px-5 pb-[max(28px,env(safe-area-inset-bottom))] pt-5">
          {!hideCaptureHint && <small className="text-[15px] font-medium text-white drop-shadow-md">แตะปุ่มเพื่อถ่ายรูป</small>}
          <button type="button" onClick={capture} disabled={selectRegion && (!start || !end || Math.abs(start.x - end.x) < 0.02 || Math.abs(start.y - end.y) < 0.02)} aria-label="ถ่ายรูป" className="grid h-[72px] w-[72px] place-items-center rounded-full border-[3px] border-white bg-transparent p-[5px] disabled:opacity-40">
            <span className="h-14 w-14 rounded-full bg-white" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
