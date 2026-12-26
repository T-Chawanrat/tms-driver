import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, CheckCircle2, FileText, MapPin, Phone, ScanLine, TriangleAlert } from "lucide-react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import DocReturnImageDialog from "../components/DocReturnImageDialog";
import ConfirmModal from "../components/ConfirmModal";
import DeliveryEvidenceCard from "../components/DeliveryEvidenceCard";
import { type SignaturePadHandle } from "../components/SignaturePad";
import CameraCaptureModal from "../components/camera/CameraCaptureModal";
import CameraScannerModal from "../components/camera/CameraScannerModal";
import type { DeliveryRecipient } from "../types/delivery";
import AxiosInstance from "../services/http";
import { completeDriverDeliveries, getDeliveryRecipient } from "../services/deliveries";
import { getCurrentLocation } from "../utils/location";

type Photo = { file: File; url: string };
const maxPhotos = 8;

export default function RecipientClose() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const navigationState = location.state as { deliveryRecipient?: DeliveryRecipient; selectedSerialKey?: string } | null;
  const stateRecipient = navigationState?.deliveryRecipient;
  const [realRecipient, setRealRecipient] = useState<DeliveryRecipient | null>(stateRecipient || null);
  const [recipientLoading, setRecipientLoading] = useState(!stateRecipient);
  const recipient = realRecipient;
  const bills = useMemo(() => (realRecipient?.bills ?? []).map((bill) => ({
        key: bill.key,
        receiveCode: bill.receiveCode,
        receiveBusinessId: bill.receiveBusinessId,
        receiveWalkinId: bill.receiveWalkinId,
        hasDocumentReturn: bill.hasDocumentReturn,
        documentReturnCreated: bill.documentReturnCreated,
        requiresAssignedSerial: bill.isImported || bill.documentSerialId != null,
        documentSerialId: bill.documentSerialId,
        documentImages: bill.documentImages ?? [],
        remarks: bill.remarks ?? [],
        media: bill.media ?? { proof: [], signatures: [] },
        serials: bill.serials.map((serial) => ({ id: serial.id, key: JSON.stringify([serial.id, serial.serialNo]), serialNo: serial.serialNo, completed: serial.completed })),
      })), [realRecipient]);
  const allSerials = useMemo(() => bills.flatMap((bill) => bill.serials.filter((serial) => !serial.completed).map((serial) => serial.key)), [bills]);
  const serialsByNumber = useMemo(() => {
    const index = new Map<string, (typeof bills)[number]["serials"]>();
    for (const bill of bills) {
      for (const serial of bill.serials) {
        const number = serial.serialNo.trim().toLocaleUpperCase();
        const matches = index.get(number) ?? [];
        matches.push(serial);
        index.set(number, matches);
      }
    }
    return index;
  }, [bills]);
  const [selected, setSelected] = useState<string[]>(() =>
    navigationState?.selectedSerialKey && allSerials.includes(navigationState.selectedSerialKey) ? [navigationState.selectedSerialKey] : [],
  );
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [photoError, setPhotoError] = useState("");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [scanFeedback, setScanFeedback] = useState("");
  const [hasSignature, setHasSignature] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [documentChoices, setDocumentChoices] = useState<Record<string, string>>({});
  const photoUrls = useRef(new Set<string>());
  const signature = useRef<SignaturePadHandle>(null);

  useEffect(() => {
    if (stateRecipient) {
      setRealRecipient(stateRecipient);
      setRecipientLoading(false);
      return;
    }
    const recipientDetailId = Number(searchParams.get("recipient_detail_id"));
    const receiveBusinessId = Number(searchParams.get("receive_business_id"));
    const receiveWalkinId = Number(searchParams.get("receive_walkin_id"));
    const params = Number.isInteger(recipientDetailId) && recipientDetailId > 0
      ? { recipient_detail_id: recipientDetailId }
      : Number.isInteger(receiveBusinessId) && receiveBusinessId > 0
        ? { receive_business_id: receiveBusinessId }
        : Number.isInteger(receiveWalkinId) && receiveWalkinId > 0
          ? { receive_walkin_id: receiveWalkinId }
          : null;
    if (!params) {
      setRealRecipient(null);
      setRecipientLoading(false);
      return;
    }
    let active = true;
    setRecipientLoading(true);
    void getDeliveryRecipient(params)
      .then((recipient) => { if (active) setRealRecipient(recipient); })
      .catch(() => { if (active) setRealRecipient(null); })
      .finally(() => { if (active) setRecipientLoading(false); });
    return () => { active = false; };
  }, [searchParams, stateRecipient]);

  useEffect(
    () => () => {
      photoUrls.current.forEach((url) => URL.revokeObjectURL(url));
      photoUrls.current.clear();
    },
    [],
  );

  const addPhotos = (files: File[]) => {
    const available = maxPhotos - photos.length;
    const images = files.filter((file) => ["image/jpeg", "image/png", "image/webp"].includes(file.type));
    if (images.length !== files.length) setPhotoError("รองรับเฉพาะรูป JPG, PNG และ WebP");
    else if (images.length > available) setPhotoError(`เพิ่มรูปได้ไม่เกิน ${maxPhotos} รูป`);
    else setPhotoError("");
    const additions = images.slice(0, Math.max(available, 0)).map((file) => {
      const url = URL.createObjectURL(file);
      photoUrls.current.add(url);
      return { file, url };
    });
    setPhotos((current) => [...current, ...additions]);
  };

  const removePhoto = (url: string) => {
    URL.revokeObjectURL(url);
    photoUrls.current.delete(url);
    setPhotos((current) => current.filter((photo) => photo.url !== url));
    setPhotoError("");
  };

  const openIssueReason = (bill: { receiveCode: string; receiveBusinessId: number | null; receiveWalkinId: number | null; serials: { key: string; serialNo: string; completed: boolean }[] }) => {
    navigate("/issues/new", {
      state: {
        deliveryIssueDraft: {
          receiveCode: bill.receiveCode,
          receiveBusinessId: bill.receiveBusinessId,
          receiveWalkinId: bill.receiveWalkinId,
          serials: bill.serials.filter((serial) => !serial.completed).map((serial) => {
            const [serialId] = JSON.parse(serial.key);
            return { serialId, serialNo: serial.serialNo };
          }),
        },
      },
    });
  };
  const selectedSet = new Set(selected);
  const selectedBills = bills.filter((bill) => bill.serials.some((serial) => selectedSet.has(serial.key)));
  const selectedBillCount = selectedBills.length;
  const documentBills = selectedBills
    .filter((bill) => bill.hasDocumentReturn && !bill.documentReturnCreated)
    .map((bill) => ({
      ...bill,
      serials: bill.serials.filter((serial) =>
        selectedSet.has(serial.key) && (!bill.requiresAssignedSerial || serial.id === bill.documentSerialId)
      ),
    }))
    .filter((bill) => bill.serials.length > 0);
  const documentChoice = (bill: (typeof documentBills)[number]) =>
    bill.requiresAssignedSerial && bill.serials.length === 1 ? bill.serials[0].key : documentChoices[bill.key];
  const documentChoicesReady = documentBills.every((bill) => bill.serials.some((serial) => documentChoice(bill) === serial.key));
  const evidenceReady = selectedBills.length > 0 && selectedBills.every((bill) =>
    bill.media.proof.length + photos.length >= 1 && bill.media.proof.length + photos.length <= 8 &&
    bill.media.signatures.length + Number(hasSignature) >= 1 && bill.media.signatures.length + Number(hasSignature) <= 4,
  );
  const mediaUrl = (url: string) => new URL(url, AxiosInstance.defaults.baseURL || window.location.origin).href;

  const complete = async () => {
    if (!realRecipient || !evidenceReady || saving) return;
    setSaving(true);
    setNotice("");
    try {
      const location = await getCurrentLocation();
      if (!location && !window.confirm("ไม่สามารถรับตำแหน่งได้ กรุณาเปิดสิทธิ์ตำแหน่งหรือตรวจสอบ GPS ต้องการบันทึกโดยไม่มีพิกัดหรือไม่?")) return;
      const body = new FormData();
      body.append("serials", JSON.stringify(selected.map((key) => { const [serial_id, serial_no] = JSON.parse(key); return { serial_id, serial_no }; })));
      body.append("document_returns", JSON.stringify(documentBills.map((bill) => {
        const [serial_id, serial_no] = JSON.parse(documentChoice(bill));
        return { receive_code: bill.receiveCode, serial_id: String(serial_id), serial_no };
      })));
      for (const photo of photos) body.append("proof_images", photo.file);
      if (hasSignature) {
        const blob = await signature.current?.toBlob();
        if (!blob) throw new Error("ไม่สามารถบันทึกลายเซ็นได้");
        body.append("sign_images", blob, "signature.png");
      }
      if (location) {
        body.append("lat", String(location.latitude));
        body.append("lng", String(location.longitude));
        body.append("accuracy_m", String(location.accuracy));
      }
      await completeDriverDeliveries(body);
      navigate("/recipients", { replace: true });
    } catch (error: any) {
      setNotice(error?.response?.data?.message || error?.message || "ไม่สามารถบันทึกการจัดส่งได้");
    } finally { setSaving(false); }
  };

  const toggleSerial = (serial: string) => {
    setSelected((current) => (current.includes(serial) ? current.filter((item) => item !== serial) : [...current, serial]));
    setNotice("");
  };

  const toggleBill = (serials: string[]) => {
    const allSelected = serials.every((serial) => selectedSet.has(serial));
    setSelected((current) => (allSelected ? current.filter((serial) => !serials.includes(serial)) : [...new Set([...current, ...serials])]));
    setNotice("");
  };

  if (recipientLoading) return <section className="px-4 py-5"><p className="rounded-xl bg-white p-4 text-center text-[15px] font-semibold text-slate-600">กำลังโหลดข้อมูลผู้รับ...</p></section>;

  if (!recipient)
    return (
      <section className="px-4 py-5">
        <p className="rounded-xl bg-white p-4 text-center text-[15px] font-semibold text-slate-600">ไม่พบข้อมูลผู้รับ กรุณากลับไปเลือกรายการอีกครั้ง</p>
        <button type="button" onClick={() => navigate("/recipients")} className="mt-3 w-full rounded-xl bg-blue-600 p-3 font-bold text-white">กลับไปรายการส่งของ</button>
      </section>
    );

  return (
    <section className="flex w-full flex-col gap-4 px-4 pb-24 pt-5 sm:px-6">
      <div className="rounded-3xl bg-gradient-to-br from-blue-700 to-blue-600 p-5 text-white shadow-xl shadow-blue-600/20">
        <p className="text-sm font-semibold text-blue-100">ผู้รับสินค้า</p>
        <h1 className="mt-1 text-lg font-bold">{recipient.name}</h1>
        <p className="mt-2 flex items-start gap-1.5 text-sm font-medium leading-5 text-blue-100">
          <MapPin size={16} className="mt-0.5 shrink-0" />
          {recipient.address}
        </p>
        <p className="mt-2 flex items-start gap-1.5 text-sm font-medium leading-5 text-blue-100">
          <Phone size={16} className="mt-0.5 shrink-0" />
          {realRecipient?.phones?.length ? realRecipient.phones.join(", ") : "ไม่ระบุเบอร์โทร"}
        </p>
        <div className="mt-4 flex gap-3 border-t border-white/20 pt-4 text-sm font-bold">
          <span>{bills.length} บิล</span>
          <span className="text-blue-200">·</span>
          <span>{allSerials.length} กล่อง</span>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-bold text-slate-900">
          เลือก SN <span className="text-red-500">*</span>
        </h2>
        <span className="shrink-0 text-sm font-bold text-blue-700">
          เลือก {selected.length}/{allSerials.length} SN
        </span>
      </div>
      <button
        type="button"
        onClick={() => {
          setScanFeedback("");
          setScanOpen(true);
        }}
        className="grid w-full grid-cols-[54px_1fr_24px] items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm active:scale-[.99]"
      >
        <span className="grid h-[54px] w-[54px] place-items-center rounded-2xl bg-blue-100 text-blue-600">
          <Camera size={29} />
        </span>
        <span className="grid gap-1">
          <b className="text-base text-slate-900">สแกน SN ด้วยกล้อง</b>
          <small className="text-sm font-medium text-slate-600">เล็งกล้องไปที่บาร์โค้ดหรือ QR Code</small>
        </span>
        <ScanLine className="text-blue-600" size={24} />
      </button>
      {scanFeedback && <p role="status" className="break-words text-sm font-semibold text-slate-700">{scanFeedback}</p>}
      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <span className="text-sm font-bold text-slate-800">เลือกทุกบิล</span>
        <input
          type="checkbox"
          checked={allSerials.length > 0 && allSerials.every((serial) => selectedSet.has(serial))}
          onChange={() => toggleBill(allSerials)}
          disabled={!allSerials.length}
          className="h-5 w-5 accent-blue-600 disabled:opacity-50"
        />
      </label>
      <div className="grid gap-3">
        {bills.map((bill) => {
          const selectedCount = bill.serials.filter((serial) => selectedSet.has(serial.key)).length;
          const availableSerials = bill.serials.filter((serial) => !serial.completed).map((serial) => serial.key);
          return (
            <article key={bill.key} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-start gap-2">
                <FileText size={19} className="mt-0.5 shrink-0 text-blue-600" />
                <div className="min-w-0 flex-1">
                  <p className="break-all text-[15px] font-bold text-slate-900">{bill.receiveCode}</p>
                  <p className="mt-1 text-sm font-medium text-slate-500">
                    เลือก {selectedCount}/{availableSerials.length}
                  </p>
                </div>
                <label className="flex shrink-0 items-center gap-2 text-sm font-bold text-blue-700">
                  <input
                    type="checkbox"
                    checked={availableSerials.length > 0 && selectedCount === availableSerials.length}
                    onChange={() => toggleBill(availableSerials)}
                    disabled={!availableSerials.length}
                    className="h-5 w-5 accent-blue-600 disabled:opacity-50"
                  />
                  เลือกทั้งหมด
                </label>
              </div>
              {bill.hasDocumentReturn && (
                <div className="mt-3 rounded-xl border border-orange-300 bg-orange-50 p-3 text-base font-semibold text-orange-800">
                  บิลนี้มีเอกสารรับกลับ กรุณารับเอกสารจากลูกค้า
                </div>
              )}
              {bill.remarks.length ? (
                <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-base font-semibold leading-6 text-amber-800">
                  <span className="whitespace-pre-line break-words">{bill.remarks.join("\n")}</span>
                </div>
              ) : null}
              {(bill.media.proof.length > 0 || bill.media.signatures.length > 0) && (
                <div className="mt-3 grid gap-2 text-sm font-semibold text-slate-600">
                  {bill.media.proof.length > 0 && (
                    <div className="grid gap-2">
                      <p>รูปการส่ง {bill.media.proof.length}/8</p>
                      <div className="flex flex-wrap gap-2">
                        {bill.media.proof.map((url, index) => (
                          <a key={`${url}-${index}`} href={mediaUrl(url)} target="_blank" rel="noreferrer">
                            <img src={mediaUrl(url)} alt={`รูปการส่ง ${index + 1}`} loading="lazy" decoding="async" className="h-16 w-16 rounded-lg border border-slate-200 object-cover" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                  {bill.media.signatures.length > 0 && (
                    <div className="grid gap-2">
                      <p>ลายเซ็นผู้รับ {bill.media.signatures.length}/4</p>
                      <div className="flex flex-wrap gap-2">
                        {bill.media.signatures.map((url, index) => (
                          <a key={`${url}-${index}`} href={mediaUrl(url)} target="_blank" rel="noreferrer">
                            <img src={mediaUrl(url)} alt={`ลายเซ็นผู้รับ ${index + 1}`} loading="lazy" decoding="async" className="h-16 w-16 rounded-lg border border-slate-200 object-cover" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
              <div className="mt-3 grid gap-2">
                {bill.serials.map((serial) => (
                  <div key={serial.key} className={`flex flex-wrap items-center gap-x-2 rounded-xl border px-3 ${serial.completed ? "border-emerald-200 bg-emerald-50" : "border-transparent bg-slate-50"}`}>
                    <label className="flex min-h-11 min-w-0 flex-1 basis-32 items-center gap-3">
                      {serial.completed ? (
                        <CheckCircle2 size={18} className="shrink-0 text-emerald-600" aria-hidden="true" />
                      ) : (
                        <input
                          type="checkbox"
                          checked={selectedSet.has(serial.key)}
                          onChange={() => toggleSerial(serial.key)}
                          className="h-4 w-4 shrink-0 accent-blue-600"
                        />
                      )}
                      <code className={`break-all text-[15px] font-semibold ${serial.completed ? "text-emerald-700" : "text-slate-700"}`}>{serial.serialNo}</code>
                    </label>
                    {!bill.documentReturnCreated && serial.id === bill.documentSerialId && (
                      <div className="ml-auto py-1">
                        <DocReturnImageDialog images={bill.documentImages.map(mediaUrl)} serial={serial.serialNo} />
                      </div>
                    )}
                    {serial.completed && <span className="ml-auto shrink-0 text-xs font-bold text-emerald-700">ส่งสำเร็จแล้ว</span>}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => openIssueReason(bill)}
                className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 text-[15px] font-bold text-red-600"
              >
                <TriangleAlert size={18} />
                แจ้งปัญหาบิลนี้
              </button>
            </article>
          );
        })}
      </div>
      <DeliveryEvidenceCard
        photos={photos}
        maxPhotos={maxPhotos}
        photoError={photoError}
        hasSignature={hasSignature}
        signatureRef={signature}
        onAddPhotos={addPhotos}
        onRemovePhoto={removePhoto}
        onOpenCamera={() => setCameraOpen(true)}
        onSignatureChange={setHasSignature}
      />
      <div className="rounded-xl bg-blue-50 p-3 text-sm font-semibold text-blue-700">
        เลือก {selected.length} กล่อง จาก {selectedBillCount} บิล
      </div>
      {notice && (
        <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-800">
          {notice}
        </p>
      )}
      <button
        type="button"
        disabled={!realRecipient || !evidenceReady || saving}
        onClick={() => setConfirmOpen(true)}
        className="h-12 rounded-xl bg-gradient-to-br from-blue-700 to-blue-600 text-[15px] font-bold text-white disabled:opacity-50"
      >
        {saving ? "กำลังบันทึก..." : "ยืนยันปิดงาน"}
      </button>
      <ConfirmModal
        open={confirmOpen}
        title="ยืนยันปิดงาน"
        description={`ส่งสำเร็จ ${selected.length} SN จาก ${selectedBillCount} บิล`}
        confirmLabel={saving ? "กำลังบันทึก..." : "ยืนยัน"}
        disabled={saving}
        confirmDisabled={!documentChoicesReady}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => { setConfirmOpen(false); void complete(); }}
      >
        {documentBills.map((bill) => (
          <div key={bill.key} className="mt-3 rounded-xl border border-orange-200 bg-orange-50 p-3 text-left">
            <p className="text-sm font-bold text-orange-800">บิลนี้มีเอกสารรับกลับ กรุณารับเอกสารจากลูกค้า</p>
            <p className="mt-1 break-all text-sm font-semibold text-slate-700">{bill.receiveCode}</p>
            <p className="mt-2 text-sm text-slate-600">เลือก SN ที่ส่งสำเร็จ 1 รายการเพื่อใช้กับเอกสารรับกลับ</p>
            {bill.serials.map((serial) => (
              <label key={serial.key} className="mt-2 flex items-center gap-2 rounded-lg bg-white p-2 text-sm text-slate-700">
                <input type="radio" name={`document-${bill.key}`} checked={documentChoice(bill) === serial.key} onChange={() => setDocumentChoices((current) => ({ ...current, [bill.key]: serial.key }))} />
                <code className="break-all">{serial.serialNo}</code>
              </label>
            ))}
          </div>
        ))}
      </ConfirmModal>
      <CameraCaptureModal
        open={cameraOpen}
        title="ถ่ายรูปการส่ง"
        fileName={`delivery-${Date.now()}.jpg`}
        onClose={() => setCameraOpen(false)}
        onCapture={(file) => addPhotos([file])}
      />
      <CameraScannerModal
        open={scanOpen}
        title="สแกน SN เพื่อเลือก"
        guide="เล็งกล้องไปที่บาร์โค้ดหรือ QR Code"
        showFrame
        onClose={() => setScanOpen(false)}
        onScan={(value) => {
          const matches = serialsByNumber.get(value.toLocaleUpperCase()) ?? [];
          if (matches.length === 1 && matches[0].completed) {
            setScanFeedback(`SN ${value} ส่งสำเร็จแล้ว`);
          } else if (matches.length === 1) {
            setSelected((current) => (current.includes(matches[0].key) ? current : [...current, matches[0].key]));
            setScanFeedback(`เลือก SN ${value} แล้ว`);
          } else {
            setScanFeedback(matches.length ? `SN ${value} มีหลายรายการ กรุณาเลือกด้วยมือ` : `ไม่พบ SN ${value} ของผู้รับรายนี้`);
          }
        }}
      />
    </section>
  );
}
