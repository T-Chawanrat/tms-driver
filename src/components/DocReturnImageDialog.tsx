import { useMemo, useRef, useState } from "react";
import Lightbox from "yet-another-react-lightbox";
import Inline from "yet-another-react-lightbox/plugins/inline";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";
import Dialog from "@mui/material/Dialog";
import SwipeableDrawer from "@mui/material/SwipeableDrawer";
import { ImageIcon, X } from "lucide-react";

export default function DocReturnImageDialog({ images, serial }: { images: string[]; serial: string }) {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState(0);
  const [fullIndex, setFullIndex] = useState<number | null>(null);
  const slides = useMemo(() => images.map((src, i) => ({ src, alt: "เอกสารรับกลับ รูปที่ " + (i + 1) })), [images]);
  const gallery = useRef<HTMLDivElement>(null);
  const dragStart = useRef<{ x: number; left: number } | null>(null);
  const dragged = useRef(false);
  const badge = "inline-flex h-[30px] items-center gap-1.5 rounded-lg border border-orange-300 bg-orange-50 px-2 text-orange-800";
  const badgeLabel = <span className="text-xs font-bold">เอกสารรับกลับ</span>;

  if (!images.length) return <span className={badge}>{badgeLabel}</span>;

  const showImages = () => {
    setCurrent(0);
    setOpen(true);
  };

  const goTo = (index: number) => {
    const strip = gallery.current;
    if (!strip || index < 0 || index >= images.length) return;
    strip.scrollTo({ left: index * strip.clientWidth, behavior: "smooth" });
  };

  const closeFullscreen = () => {
    if (fullIndex !== null) goTo(fullIndex);
    setFullIndex(null);
  };

  return (
    <>
      <button type="button" onClick={showImages}
        aria-label={`เปิดภาพเอกสารรับกลับ ${images.length} รูป`}
        className={`${badge} active:bg-orange-100`}>
        {badgeLabel}
        <ImageIcon size={16} aria-hidden="true" />
      </button>
      <SwipeableDrawer
        anchor="bottom"
        open={open}
        onOpen={showImages}
        onClose={() => setOpen(false)}
        disableSwipeToOpen
        ModalProps={{ keepMounted: false }}
        slotProps={{
          paper: {
            role: "dialog",
            "aria-label": "เอกสารรับกลับ " + serial,
            sx: {
              height: "58dvh", maxWidth: 560, mx: "auto", borderRadius: "20px 20px 0 0",
              pb: images.length > 1 ? "env(safe-area-inset-bottom)" : "max(6px, env(safe-area-inset-bottom))",
              "@media (max-height: 480px)": { height: "85dvh" },
            },
          },
        }}
      >
        <div className="mx-auto mt-1.5 h-1 w-10 shrink-0 rounded-full bg-slate-300" />
        <div className="flex shrink-0 items-center gap-2 pl-3 pr-1">
          <h2 className="shrink-0 text-sm font-bold text-slate-900">เอกสารรับกลับ</h2>
          <span className="min-w-0 flex-1 truncate text-xs text-slate-600" title={serial}>{serial}</span>
          <button type="button" aria-label="ปิดรูป" className="grid size-11 shrink-0 place-items-center" onClick={() => setOpen(false)}>
            <X size={19} />
          </button>
        </div>
        <div ref={gallery}
          className="mx-3 flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain rounded-xl bg-slate-50 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          onScroll={({ currentTarget }) => {
            if (currentTarget.clientWidth) setCurrent(Math.round(currentTarget.scrollLeft / currentTarget.clientWidth));
          }}>
          {images.map((url, index) => (
            <button key={url} type="button"
              onPointerDown={(event) => {
                dragged.current = false;
                if (event.pointerType !== "mouse" || event.button !== 0 || images.length < 2) return;
                const strip = gallery.current;
                if (!strip) return;
                dragStart.current = { x: event.clientX, left: strip.scrollLeft };
                strip.style.scrollSnapType = "none";
                event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onPointerMove={(event) => {
                const start = dragStart.current;
                const strip = gallery.current;
                if (!start || !strip) return;
                const distance = start.x - event.clientX;
                if (Math.abs(distance) > 5) dragged.current = true;
                if (dragged.current) strip.scrollLeft = start.left + distance;
              }}
              onLostPointerCapture={() => {
                const strip = gallery.current;
                if (!dragStart.current || !strip) return;
                dragStart.current = null;
                const nearest = Math.round(strip.scrollLeft / strip.clientWidth);
                strip.style.scrollSnapType = "";
                goTo(nearest);
              }}
              onClick={(event) => {
                if (!dragged.current || event.detail === 0) setFullIndex(index);
              }}
              aria-label={`ดูรูปที่ ${index + 1} เต็มจอ`}
              className="h-full w-full shrink-0 snap-center snap-always cursor-grab select-none active:cursor-grabbing">
              <img src={url} draggable={false} alt={"เอกสารรับกลับ รูปที่ " + (index + 1)}
                className="h-full w-full object-contain" />
            </button>
          ))}
        </div>
        {images.length > 1 && (
          <div className="flex shrink-0 justify-center">
            {images.map((url, index) => (
              <button type="button" key={url} aria-label={"รูปที่ " + (index + 1)}
                aria-current={index === current}
                className="grid h-8 w-8 place-items-center"
                onClick={() => goTo(index)}>
                <span className={`size-2 rounded-full ${index === current ? "bg-orange-500" : "bg-slate-300"}`} />
              </button>
            ))}
          </div>
        )}
      </SwipeableDrawer>
      <Dialog fullScreen open={fullIndex !== null} onClose={closeFullscreen}
        aria-label={"เอกสารรับกลับ " + serial} slotProps={{ paper: { sx: { bgcolor: "black" } } }}>
        {fullIndex !== null && (
          <div className="h-full w-full touch-none" onWheelCapture={(event) => event.stopPropagation()}>
            <Lightbox
              plugins={[Inline, Zoom]}
              slides={slides}
              index={fullIndex}
              on={{ view: ({ index }) => setFullIndex(index) }}
              controller={{ touchAction: "none" }}
              carousel={{ finite: true, padding: 0 }}
              zoom={{ maxZoomPixelRatio: 3, doubleClickMaxStops: 2 }}
              render={{ buttonPrev: () => null, buttonNext: () => null, buttonZoom: () => null }}
            />
            {images.length > 1 && (
              <span className="pointer-events-none absolute bottom-[max(16px,env(safe-area-inset-bottom))] left-1/2 z-10 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-xs text-white">
                {fullIndex + 1} / {images.length}
              </span>
            )}
          </div>
        )}
        <button type="button" aria-label="ออกจากเต็มจอ" onClick={closeFullscreen}
          className="absolute right-3 z-10 top-[max(12px,env(safe-area-inset-top))] grid size-11 place-items-center rounded-full bg-black/60 text-white">
          <X size={22} />
        </button>
      </Dialog>
    </>
  );
}
