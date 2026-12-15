import { useEffect, useRef, useState } from "react";
import { LocateFixed, MapPin } from "lucide-react";
import { getCurrentLocation, type CurrentLocation } from "../utils/location";

export default function TruckCloseLocation({ onChange }: { onChange: (location: CurrentLocation | null) => void }) {
  const [location, setLocation] = useState<CurrentLocation | null>(null);
  const [message, setMessage] = useState("กำลังค้นหาตำแหน่ง...");
  const request = useRef(0);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const refresh = async () => {
    const current = ++request.current;
    setMessage("กำลังค้นหาตำแหน่ง...");
    const value = await getCurrentLocation();
    if (current !== request.current) return;
    setLocation(value);
    onChangeRef.current(value);
    setMessage(value ? "" : "ไม่สามารถรับตำแหน่งได้ กรุณาตรวจสอบสิทธิ์ตำแหน่ง");
  };

  useEffect(() => {
    void refresh();
    return () => {
      request.current++;
    };
  }, []);

  return (
    <div className="grid gap-1.5 rounded-2xl border border-slate-200 bg-white p-4">
      <span className="text-sm font-bold text-slate-700">ตำแหน่งปัจจุบัน</span>
      <div className="flex min-h-12 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 pl-3">
        <MapPin size={19} className="shrink-0 text-slate-500" />
        <span className="min-w-0 flex-1 break-all text-sm font-medium text-slate-700">
          {location ? `${location.latitude.toFixed(6)}, ${location.longitude.toFixed(6)}` : "ยังไม่ได้รับตำแหน่ง"}
        </span>
        <button
          type="button"
          onClick={() => void refresh()}
          className="m-1 flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-blue-100 px-3 text-sm font-bold text-blue-700 active:bg-blue-200"
        >
          <LocateFixed size={18} />
          รับตำแหน่ง
        </button>
      </div>
      {message && (
        <p role="status" className="text-sm text-slate-600">
          {message}
        </p>
      )}
    </div>
  );
}
