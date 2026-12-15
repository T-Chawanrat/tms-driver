import { useEffect, useState } from "react";
import { CarFront, Truck } from "lucide-react";
import AxiosInstance from "../services/http";
import { useDriverAuth } from "../context/AuthContext";
import type { Navigate } from "../types/driver";
import ConfirmModal from "../components/ConfirmModal";
import Select from "../components/Select";

type DriverType = "EMPLOYEE" | "CONTRACTOR";
type RouteOption = { route_id: number; route_code?: string | null; route_name?: string | null };
type Vehicle = { id: number; license_plate: string; license_plate_province?: string | null; model?: string | null };
type ContractorVehicle = { vehicle_contractor_id: number; license_plate: string; license_plate_province?: string | null; model?: string | null };

export default function DeliveryTruckCreate({ go }: { go: Navigate }) {
  const { driver } = useDriverAuth();
  const [driverType, setDriverType] = useState<DriverType>();
  const [routes, setRoutes] = useState<RouteOption[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [contractorVehicle, setContractorVehicle] = useState<ContractorVehicle | null>(null);
  const [route, setRoute] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    const loadOptions = async () => {
      try {
        setLoading(true);
        const { data } = await AxiosInstance.get<{
          data?: { driver_type?: DriverType; routes?: RouteOption[]; vehicles?: Vehicle[]; contractor_vehicle?: ContractorVehicle | null };
        }>("/driver/delivery-trucks/options");
        setDriverType(data?.data?.driver_type || "EMPLOYEE");
        setRoutes(data?.data?.routes || []);
        setVehicles(data?.data?.vehicles || []);
        setContractorVehicle(data?.data?.contractor_vehicle || null);
      } catch (exception: any) {
        setError(exception.response?.data?.message || "โหลดข้อมูลสำหรับสร้างใบรถไม่สำเร็จ");
      } finally {
        setLoading(false);
      }
    };

    void loadOptions();
  }, []);

  const create = async () => {
    if (!route) return setError("กรุณาเลือกสายรถ");
    if (driverType === "EMPLOYEE" && !vehicle) return setError("กรุณาเลือกรถ");

    try {
      setSaving(true);
      setError("");
      const { data } = await AxiosInstance.post("/driver/delivery-trucks", {
        route_id: Number(route),
        vehicle_id: driverType === "EMPLOYEE" ? Number(vehicle) : null,
      });
      go("DELIVERY_SCAN", data?.data?.truck_load_id);
    } catch (exception: any) {
      setError(exception.response?.data?.message || "สร้างใบรถกระจายไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  };

  const openConfirm = () => {
    if (!route) return setError("กรุณาเลือกสายรถ");
    if (driverType === "EMPLOYEE" && !vehicle) return setError("กรุณาเลือกรถ");
    setError("");
    setConfirmOpen(true);
  };

  const driverName = [driver?.first_name, driver?.last_name].filter(Boolean).join(" ") || driver?.username;
  const contractorVehicleName =
    contractorVehicle &&
    [contractorVehicle.license_plate, contractorVehicle.license_plate_province, contractorVehicle.model].filter(Boolean).join(" · ");

  return (
    <section className="flex w-full flex-col gap-4 px-4 pb-24 pt-5 sm:px-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">สร้างใบรถกระจาย</h1>
      </div>
      <div className="grid gap-1 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <small className="text-[13px] font-semibold text-slate-600">คนขับ</small>
        <b className="flex items-center gap-2 text-base font-bold text-slate-900">
          <Truck size={17} />
          {driverName}
        </b>
        <small className="text-[13px] font-medium text-slate-600">{driverType === "CONTRACTOR" ? "รถเสริม" : "พนักงาน"}</small>
      </div>
      {loading ? (
        <p className="rounded-xl bg-slate-50 p-4 text-center text-[15px] font-medium text-slate-500">กำลังโหลดข้อมูล...</p>
      ) : (
        <>
          {driverType === "EMPLOYEE" ? (
            <div className="grid gap-1.5 text-sm font-bold text-slate-700">
            <span>รถ <span className="text-red-500">*</span></span>
            <Select
              aria-label="รถ"
              className="h-12 text-base font-medium"
              value={vehicle}
              onChange={setVehicle}
              placeholder="เลือกทะเบียนรถ"
              options={vehicles.map((item) => ({
                value: String(item.id),
                label: [item.license_plate, item.license_plate_province, item.model].filter(Boolean).join(" · "),
              }))}
            />
            </div>
          ) : (
            <div className="grid gap-1 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <small className="text-[13px] font-semibold text-slate-600">ทะเบียนรถ</small>
              <b className="flex items-center gap-2 text-base font-bold text-slate-900">
                <CarFront size={17} />
                {contractorVehicleName || "ไม่พบข้อมูลรถ"}
              </b>
            </div>
          )}
          <div className="grid gap-1.5 text-sm font-bold text-slate-700">
          <span>สายรถ <span className="text-red-500">*</span></span>
          <Select
            aria-label="สายรถ"
            className="h-12 text-base font-medium"
            value={route}
            onChange={setRoute}
            placeholder="เลือกสายรถ"
            options={routes.map((item) => ({
              value: String(item.route_id),
              label: [item.route_code, item.route_name].filter(Boolean).join(" - "),
            }))}
          />
          </div>
        </>
      )}
      {error ? <p className="rounded-xl bg-red-50 p-3 text-[15px] font-medium text-red-700">{error}</p> : null}
      <button
        className="h-12 rounded-xl bg-gradient-to-br from-blue-700 to-blue-600 text-[15px] font-bold text-white shadow-lg shadow-blue-600/20 disabled:bg-slate-300 disabled:shadow-none"
        onClick={openConfirm}
        disabled={loading || saving || !driverType}
      >
        {saving ? "กำลังสร้าง..." : "สร้างและเริ่มสแกน"}
      </button>
      <ConfirmModal
        open={confirmOpen}
        title="สร้างใบรถกระจาย"
        description="เมื่อยืนยันแล้ว จะเข้าสู่หน้าสแกน SN"
        confirmLabel={saving ? "กำลังสร้าง..." : "ยืนยัน"}
        disabled={saving}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => { setConfirmOpen(false); void create(); }}
      />
    </section>
  );
}
