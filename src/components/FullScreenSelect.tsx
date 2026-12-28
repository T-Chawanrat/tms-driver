import { useEffect, useId, useRef, useState } from "react";
import useMediaQuery from "@mui/material/useMediaQuery";
import Dialog from "@mui/material/Dialog";
import { ArrowLeft, Check, ChevronDown, Search, X } from "lucide-react";

type Props = {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  placeholder: string;
  required?: boolean;
  disabled?: boolean;
  error?: string;
};

const normalize = (text: string) => text.toLowerCase().replace(/[\s·-]/g, "");

export default function FullScreenSelect({ label, value, options, onChange, placeholder, required, disabled, error }: Props) {
  const fullScreen = useMediaQuery("(pointer: coarse), (max-width: 600px)");
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const panel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const selected = options.find((item) => item.value === value);
  const term = normalize(query);
  const results = term ? options.filter((item) => normalize(item.label).includes(term)) : options;

  // Mobile keyboards can shrink the visible area without resizing the dialog.
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!open || !fullScreen || !viewport) return;
    function resize() {
      if (!panel.current || !viewport) return;
      panel.current.style.height = viewport.height + "px";
      panel.current.style.top = viewport.offsetTop + "px";
    }
    const element = panel.current;
    resize();
    viewport.addEventListener("resize", resize);
    viewport.addEventListener("scroll", resize);
    return () => {
      element?.style.removeProperty("height");
      element?.style.removeProperty("top");
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", resize);
    };
  }, [open, fullScreen]);

  function search(text: string) {
    setQuery(text);
    if (list.current) list.current.scrollTop = 0;
  }

  return (
    <div className="grid min-w-0 gap-1.5 text-sm font-bold text-slate-700">
      <span>{label}{required && <span className="text-red-500"> *</span>}</span>
      <button
        type="button"
        aria-label={label + " " + (selected?.label || placeholder)}
        aria-haspopup="dialog"
        disabled={disabled}
        className="flex h-12 min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-300 bg-white px-3 text-left disabled:opacity-60"
        onClick={() => { setQuery(""); setOpen(true); }}
      >
        <span className={"truncate text-base font-medium " + (selected ? "text-slate-900" : "text-slate-500")}>{selected?.label || placeholder}</span>
        <ChevronDown size={18} className="shrink-0 text-slate-500" />
      </button>
      {error && <span className="text-red-600">{error}</span>}

      <Dialog
        fullScreen={fullScreen}
        fullWidth
        maxWidth={false}
        slotProps={{
          paper: {
            sx: fullScreen ? undefined : {
              maxWidth: 520,
              maxHeight: "min(75dvh, calc(100dvh - 64px))",
              height: 110 + 44 * Math.min(8, Math.max(2, options.length)),
              borderRadius: 3,
            },
          },
        }}
        open={open}
        onClose={() => setOpen(false)}
        aria-labelledby={titleId}
        transitionDuration={0}
      >
        <div ref={panel} className="absolute inset-x-0 top-0 flex h-full flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-slate-900">
          <header className="shrink-0 border-b border-slate-200 px-4 pb-3">
            <div className="flex h-14 items-center gap-1">
              <button type="button" aria-label={fullScreen ? "ย้อนกลับ" : "ปิด"} className={fullScreen ? "-ml-3 grid size-11 place-items-center" : "order-last -mr-2 ml-auto grid size-9 cursor-pointer place-items-center rounded-full hover:bg-slate-100"} onClick={() => setOpen(false)}>
                {fullScreen ? <ArrowLeft size={22} /> : <X size={19} />}
              </button>
              <h2 id={titleId} className="text-lg font-bold">เลือก{label}</h2>
            </div>
            <div className={`flex items-center gap-2 rounded-xl bg-slate-100 px-3 focus-within:ring-2 focus-within:ring-blue-500 ${fullScreen ? "h-12" : "h-10"}`}>
              <Search size={19} className="text-slate-500" />
              <input
                ref={input}
                autoFocus
                type="search"
                autoComplete="off"
                aria-label={"ค้นหา" + label}
                placeholder={label === "ทะเบียนรถ" ? "ค้นหาทะเบียนรถหรือจังหวัด" : "ค้นหารหัสหรือชื่อสายรถ"}
                className="min-w-0 flex-1 bg-transparent text-base outline-none [&::-webkit-search-cancel-button]:hidden"
                value={query}
                onChange={(event) => search(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    event.currentTarget.blur();
                  }
                }}
              />
              {query && <button type="button" aria-label="ล้างคำค้น" className="-mr-3 grid size-11 place-items-center" onClick={() => { search(""); input.current?.focus(); }}><X size={18} /></button>}
            </div>
          </header>
          <div ref={list} className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto overscroll-contain">
            {results.map((item) => (
              <button
                key={item.value}
                type="button"
                aria-pressed={item.value === value}
                className={`flex w-full items-center justify-between gap-3 px-4 text-left active:bg-slate-100 aria-pressed:bg-blue-50 aria-pressed:text-blue-700 ${fullScreen ? "min-h-14 py-3" : "min-h-11 py-2 hover:bg-slate-50"}`}
                onClick={() => { onChange(item.value); setOpen(false); }}
              >
                <span className={fullScreen ? undefined : "text-[15px]"}>{item.label}</span>
                {item.value === value && <Check size={20} className="shrink-0" />}
              </button>
            ))}
            {!results.length && <p role="status" className="py-6 text-center text-sm text-slate-500">ไม่พบ{label}</p>}
          </div>
        </div>
      </Dialog>
    </div>
  );
}
