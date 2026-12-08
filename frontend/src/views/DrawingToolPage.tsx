"use client";

import React, { useMemo, useRef, useState } from 'react';
import {
  Maximize2,
  X,
  RotateCcw,
  AlertTriangle,
  Download,
  Send,
  CheckCircle2,
  Loader2,
  Ruler,
  Layers,
  ShieldCheck,
  Printer,
} from 'lucide-react';
import Link from 'next/link';
import PageHeader from '../components/shared/PageHeader';
import ElevatorDrawingSheet from '../components/drawing/ElevatorDrawingSheet';
import {
  calculateElevatorSpecs,
  DEFAULT_DRAWING_INPUT,
  DrawingCounterweightPosition,
  DrawingDoorType,
  DrawingElevatorType,
  ElevatorDrawingInput,
} from '../lib/elevatorDrawingCalculator';
import { useSiteSettings } from '../hooks/useSiteSettings';
import api from '../lib/api';

const QUICK_PRESETS = [
  { label: '350kg (1300×1400)', width: 1300, depth: 1400, pit: 800 },
  { label: 'Tiêu chuẩn (1500×1500)', width: 1500, depth: 1500, pit: 800 },
  { label: '450kg (1600×1600)', width: 1600, depth: 1600, pit: 1000 },
];

export default function DrawingToolPage() {
  const { drawingToolEnabled, isLoading: settingsLoading } = useSiteSettings();
  const [input, setInput] = useState<ElevatorDrawingInput>(DEFAULT_DRAWING_INPUT);
  const [zoomOpen, setZoomOpen] = useState(false);

  // Lead form state
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const previewRef = useRef<HTMLDivElement | null>(null);
  const specs = useMemo(() => calculateElevatorSpecs(input), [input]);

  if (!settingsLoading && !drawingToolEnabled) {
    return (
      <div className="min-h-screen bg-[#f3f4f5]">
        <PageHeader
          badge="Công cụ kỹ thuật"
          title="Bản Vẽ Thang Máy Theo Kích Thước"
          subtitle="Tính năng tạo bản vẽ tự động hiện đang tạm đóng để nâng cấp cho phiên bản tiếp theo."
          breadcrumbs={[{ label: 'Bản vẽ thang máy' }]}
        />
        <main className="max-w-container mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="max-w-lg mx-auto bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-sm space-y-4">
            <h2 className="text-xl font-bold text-slate-900">
              Tính năng đang tạm ẩn
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Công cụ bản vẽ thang máy tự động đang được hoàn thiện và sẽ ra mắt ở phiên bản tiếp theo. Quý khách cần bản vẽ kỹ thuật hố thang vui lòng liên hệ trực tiếp Hotline <strong className="text-[#285c9a]">0898 424 666</strong>.
            </p>
            <Link
              href="/"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#0d1f35] text-white text-sm font-semibold hover:bg-[#19375a] transition-colors"
            >
              Quay về trang chủ
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const handleStopsChange = (newStops: number) => {
    const safeStops = Math.min(12, Math.max(2, newStops));
    const floorCount = safeStops - 1;
    setInput((prev) => {
      const nextFloors = Array.from(
        { length: floorCount },
        (_, i) => prev.floorHeights[i] ?? 3300
      );
      return { ...prev, stops: safeStops, floorHeights: nextFloors };
    });
  };

  const handleFloorHeightChange = (index: number, value: number) => {
    setInput((prev) => {
      const next = [...prev.floorHeights];
      next[index] = value;
      return { ...prev, floorHeights: next };
    });
  };

  const handleDownloadSvg = () => {
    const svgEl = previewRef.current?.querySelector('svg');
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svgEl);
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ban-ve-thang-may-${specs.modelCode.toLowerCase()}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSubmitLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const trimmedPhone = phone.trim();
    const trimmedName = name.trim();

    if (!trimmedName) {
      setSubmitError('Vui lòng nhập họ và tên của bạn.');
      return;
    }
    if (!/^(0|\+84)[0-9]{8,10}$/.test(trimmedPhone.replace(/\s+/g, ''))) {
      setSubmitError('Số điện thoại không hợp lệ (ví dụ: 0912345678).');
      return;
    }

    setSubmitting(true);
    try {
      const floorList = input.floorHeights
        .slice(0, specs.stops - 1)
        .map((h, i) => `T${i + 1}: ${h}mm`)
        .join(', ');

      const summaryMessage = [
        `[YÊU CẦU BỘ BẢN VẼ THI CÔNG CHI TIẾT]`,
        `- Loại thang: ${specs.elevatorTypeLabel}`,
        `- Kiểu cửa: ${specs.doorTypeLabel}`,
        `- Vị trí đối trọng: ${specs.counterweightPositionLabel}`,
        `- Mã hiệu dự kiến: ${specs.modelCode} (${specs.lineName})`,
        `- Tải trọng: ${specs.loadKg} kg (${specs.persons} người)`,
        `- Kích thước phủ bì/hố: ${specs.outerWidth} × ${specs.outerDepth} mm`,
        `- Lọt lòng hố: ${specs.clearWidth} × ${specs.clearDepth} mm`,
        `- Cabin: ${specs.cabinWidth} × ${specs.cabinDepth} mm`,
        `- Cửa tầng: ${specs.doorWidth} × ${specs.doorHeight} mm`,
        `- Hố Pit: ${specs.pitDepth} mm | OH: ${specs.ohHeight} mm`,
        `- Số điểm dừng: ${specs.stops} (${floorList})`,
        note.trim() ? `- Ghi chú: ${note.trim()}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      await api.post('/public/contacts', {
        name: trimmedName,
        phone: trimmedPhone,
        email: email.trim() || undefined,
        service: 'Nhận bản vẽ kỹ thuật thang máy',
        message: summaryMessage,
      });

      setSubmitSuccess(true);
      setName('');
      setPhone('');
      setEmail('');
      setNote('');
    } catch {
      setSubmitError('Có lỗi xảy ra khi gửi yêu cầu. Vui lòng thử lại hoặc gọi hotline 0898 424 666.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f3f4f5]">
      <PageHeader
        badge="Công cụ kỹ thuật"
        title="Bản Vẽ Thang Máy Theo Kích Thước"
        subtitle="Nhập kích thước hố thang thực tế để xem trước bản vẽ mặt bằng, mặt cắt đứng và nhận thông số kỹ thuật chuẩn xác từ kỹ sư Hải Phát."
        breadcrumbs={[{ label: 'Bản vẽ thang máy' }]}
        telemetryTag="TCVN 6395 · EN 81-20/50"
      />

      <main className="max-w-container mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* LEFT SIDEBAR: INPUT CONTROLS */}
          <aside className="lg:col-span-4 xl:col-span-3 space-y-4 lg:sticky lg:top-24">
            {/* 1. TÍNH THEO HỐ */}
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5">
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Tính theo hố
                </h2>
                <span className="text-[11px] font-mono font-semibold text-[#285c9a] bg-blue-50 px-2 py-0.5 rounded">
                  {specs.modelCode}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-[11px] text-slate-400 font-medium">Dòng thang</p>
                  <p className="font-bold text-slate-800">{specs.lineName}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400 font-medium">Tải trọng</p>
                  <p className="font-bold text-[#285c9a]">{specs.loadKg} kg</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400 font-medium">Cabin</p>
                  <p className="font-bold text-slate-800">
                    {specs.cabinWidth} × {specs.cabinDepth}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400 font-medium">Cửa tầng</p>
                  <p className="font-bold text-slate-800">
                    {specs.doorWidth} × {specs.doorHeight}
                  </p>
                </div>
              </div>
            </section>

            {/* 2. THANG VÀ CỬA */}
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5 space-y-3.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 pb-2 border-b border-slate-100">
                Thang và cửa
              </h2>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Loại thang
                  </label>
                  <select
                    value={input.elevatorType}
                    onChange={(e) =>
                      setInput((prev) => ({
                        ...prev,
                        elevatorType: e.target.value as DrawingElevatorType,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-[#285c9a] focus:outline-none focus:ring-2 focus:ring-[#285c9a]/15"
                  >
                    <option value="thang_kinh">Thang kính</option>
                    <option value="thang_xay">Thang xây</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Loại cửa
                  </label>
                  <select
                    value={input.doorType}
                    onChange={(e) =>
                      setInput((prev) => ({
                        ...prev,
                        doorType: e.target.value as DrawingDoorType,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-[#285c9a] focus:outline-none focus:ring-2 focus:ring-[#285c9a]/15"
                  >
                    <option value="co">Mở tim (CO)</option>
                    <option value="so">Mở lùa (SO)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Vị trí đối trọng
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { value: 'rear', label: 'Phía sau' },
                      { value: 'left', label: 'Bên trái' },
                      { value: 'right', label: 'Bên phải' },
                    ] as { value: DrawingCounterweightPosition; label: string }[]
                  ).map((opt) => {
                    const active = (input.counterweightPosition ?? 'rear') === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setInput((prev) => ({
                            ...prev,
                            counterweightPosition: opt.value,
                          }))
                        }
                        className={`px-2 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                          active
                            ? 'border-[#285c9a] bg-blue-50 text-[#285c9a]'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed">
                {input.elevatorType === 'thang_kinh'
                  ? 'Thang kính dùng khung thép định hình, tiết kiệm diện tích và lấy sáng tự nhiên.'
                  : 'Thang xây hố cột bê tông tường gạch, kết cấu vững chắc, chi phí tối ưu.'}
              </p>
            </section>

            {/* 3. HỐ VÀ PIT */}
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5 space-y-3.5">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Ruler size={13} className="text-[#285c9a]" />
                  Hố và Pit
                </h2>
              </div>

              {/* Quick Presets */}
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() =>
                      setInput((prev) => ({
                        ...prev,
                        shaftWidth: p.width,
                        shaftDepth: p.depth,
                        pitDepth: p.pit,
                      }))
                    }
                    className="text-[11px] font-medium px-2 py-1 rounded-md border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-[#285c9a]/40 hover:text-[#285c9a] text-slate-600 transition-colors"
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {input.elevatorType === 'thang_kinh' ? 'Rộng phủ bì (AH)' : 'Rộng thông thủy (AH)'}
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min={1000}
                      max={3500}
                      step={50}
                      value={input.shaftWidth}
                      onChange={(e) =>
                        setInput((prev) => ({ ...prev, shaftWidth: Number(e.target.value) }))
                      }
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-2 pr-9 text-xs font-semibold text-slate-800 focus:border-[#285c9a] focus:outline-none focus:ring-2 focus:ring-[#285c9a]/15"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">
                      mm
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {input.elevatorType === 'thang_kinh' ? 'Sâu phủ bì (BH)' : 'Sâu thông thủy (BH)'}
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min={1000}
                      max={3500}
                      step={50}
                      value={input.shaftDepth}
                      onChange={(e) =>
                        setInput((prev) => ({ ...prev, shaftDepth: Number(e.target.value) }))
                      }
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-2 pr-9 text-xs font-semibold text-slate-800 focus:border-[#285c9a] focus:outline-none focus:ring-2 focus:ring-[#285c9a]/15"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">
                      mm
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Hố Pit
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min={250}
                    max={2200}
                    step={50}
                    value={input.pitDepth}
                    onChange={(e) =>
                      setInput((prev) => ({ ...prev, pitDepth: Number(e.target.value) }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-2 pr-9 text-xs font-semibold text-slate-800 focus:border-[#285c9a] focus:outline-none focus:ring-2 focus:ring-[#285c9a]/15"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">
                    mm
                  </span>
                </div>
              </div>
            </section>

            {/* 4. TẦNG VÀ OH */}
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5 space-y-3.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 pb-2 border-b border-slate-100 flex items-center gap-1.5">
                <Layers size={13} className="text-[#285c9a]" />
                Tầng và OH
              </h2>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Số điểm dừng
                </label>
                <select
                  value={input.stops}
                  onChange={(e) => handleStopsChange(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-800 focus:border-[#285c9a] focus:outline-none focus:ring-2 focus:ring-[#285c9a]/15"
                >
                  {Array.from({ length: 11 }, (_, idx) => idx + 2).map((s) => (
                    <option key={s} value={s}>
                      {s} điểm dừng
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {Array.from({ length: input.stops - 1 }, (_, idx) => (
                  <div key={idx}>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Chiều cao Tầng {idx + 1}
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min={2200}
                        max={6000}
                        step={50}
                        value={input.floorHeights[idx] ?? 3300}
                        onChange={(e) => handleFloorHeightChange(idx, Number(e.target.value))}
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 pr-9 text-xs font-semibold text-slate-800 focus:border-[#285c9a] focus:outline-none focus:ring-2 focus:ring-[#285c9a]/15"
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">
                        mm
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  OH (Tầng trên cùng)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min={2600}
                    max={6000}
                    step={50}
                    value={input.ohHeight}
                    onChange={(e) =>
                      setInput((prev) => ({ ...prev, ohHeight: Number(e.target.value) }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-2.5 py-2 pr-9 text-xs font-semibold text-slate-800 focus:border-[#285c9a] focus:outline-none focus:ring-2 focus:ring-[#285c9a]/15"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">
                    mm
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setInput(DEFAULT_DRAWING_INPUT)}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
              >
                <RotateCcw size={13} />
                Khôi phục thông số mặc định
              </button>
            </section>
          </aside>

          {/* MAIN CONTENT: DRAWING PREVIEW + LEAD FORM */}
          <div className="lg:col-span-8 xl:col-span-9 space-y-6">
            {specs.warnings.length > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3">
                <AlertTriangle size={18} className="text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm text-amber-900 space-y-1">
                  <p className="font-bold">Lưu ý kỹ thuật cho kích thước hiện tại:</p>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {specs.warnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* Drawing Sheet Preview */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 sm:p-6">
              <div
                ref={previewRef}
                className="w-full mx-auto border border-slate-200 shadow-md rounded-lg overflow-hidden bg-white"
              >
                <ElevatorDrawingSheet input={input} specs={specs} />
              </div>

              {/* Action Buttons under Drawing */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 shadow-2xs transition-colors"
                >
                  <Maximize2 size={15} className="text-[#285c9a]" />
                  Phóng to
                </button>

                <button
                  type="button"
                  onClick={handleDownloadSvg}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 shadow-2xs transition-colors"
                >
                  <Download size={15} className="text-[#285c9a]" />
                  Tải bản vẽ xem trước (SVG)
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 shadow-2xs transition-colors print:hidden"
                >
                  <Printer size={15} className="text-[#285c9a]" />
                  In / Lưu PDF
                </button>
              </div>
            </div>

            {/* Technical Notes from BV CHUẨN Hải Phát */}
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 uppercase tracking-wide mb-4 pb-2.5 border-b border-slate-100">
                Các hạng mục xây dựng chuẩn bị trước khi lắp đặt (Theo tiêu chuẩn Hải Phát)
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs text-slate-600 leading-relaxed">
                <div className="space-y-1.5">
                  <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                    I. Hố thang
                  </h3>
                  <p>1. Xây dựng đúng kích thước, sai lệch chiều rộng mỗi bên +40/-20 mm, độ thẳng đứng ≤ 10 mm.</p>
                  <p>2. Chống thấm đáy hố Pit (khoan sâu 100 mm không thấm nước), làm cầu thang xuống hố Pit.</p>
                  <p>3. Làm lanh tô cửa tầng và đà giữ rail (100×200) ở vách sau và 2 bên vách theo bản vẽ.</p>
                  <p>4. Chừa lỗ lắp cửa tầng, hộp button và hoàn thiện tường/sàn sau khi lắp đặt.</p>
                </div>
                <div className="space-y-1.5">
                  <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                    II. Phòng máy / Đỉnh giếng
                  </h3>
                  <p>1. Làm móc treo palan chịu tải 3T (thép ≥ Ø16) ở nóc phòng máy / đỉnh giếng thang.</p>
                  <p>2. Chừa các lỗ kỹ thuật trên sàn phòng máy theo bản vẽ chi tiết.</p>
                  <p>3. Lắp hệ thống thông gió (máy lạnh, cửa sổ hoặc quạt hút) giữ nhiệt độ phòng máy &lt; 35°C.</p>
                  <p>4. Lắp cửa phòng máy có khóa, đèn chiếu sáng và lối đi thuận tiện.</p>
                </div>
                <div className="space-y-1.5">
                  <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                    III. Cung cấp điện
                  </h3>
                  <p>1. Kéo đường dây nguồn đến phòng máy (điện 3 Phase 380V / 1 Phase), điện trở tiếp địa ≤ 4 Ohm.</p>
                  <p>2. Lắp hộp điện nguồn tại độ cao 1200 mm so với sàn phòng máy (kèm CB bảo vệ phù hợp).</p>
                  <p>3. Tách riêng nguồn động lực (30A) và nguồn chiếu sáng (AC 220V - 05A).</p>
                </div>
              </div>
            </section>

            {/* Lead Capture Form: Nhận bộ bản vẽ thi công đầy đủ */}
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 mb-6 border-b border-slate-100">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#285c9a] mb-1">
                    <ShieldCheck size={14} />
                    Miễn phí từ kỹ sư Hải Phát
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                    Nhận bộ bản vẽ thi công đầy đủ (File CAD / PDF)
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Kỹ sư sẽ kiểm tra lại kết cấu hố thang, tối ưu kích thước cabin và gửi bản vẽ chi tiết cho công trình của bạn.
                  </p>
                </div>
              </div>

              {submitSuccess ? (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-6 text-center space-y-2">
                  <CheckCircle2 size={36} className="text-emerald-600 mx-auto" />
                  <h3 className="text-lg font-bold text-emerald-900">
                    Đã tiếp nhận yêu cầu bản vẽ!
                  </h3>
                  <p className="text-sm text-emerald-800 max-w-lg mx-auto">
                    Thông số hố thang ({specs.outerWidth}×{specs.outerDepth}mm, {specs.stops} điểm dừng) đã được chuyển tới bộ phận kỹ thuật. Chúng tôi sẽ liên hệ gửi file CAD/PDF trong thời gian sớm nhất.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmitSuccess(false)}
                    className="mt-3 inline-flex items-center px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors"
                  >
                    Gửi yêu cầu cho công trình khác
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitLead} className="space-y-4">
                  {submitError && (
                    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-700 font-medium">
                      {submitError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Họ và tên <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Nguyễn Văn A"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 focus:border-[#285c9a] focus:outline-none focus:ring-2 focus:ring-[#285c9a]/15"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Số điện thoại <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="tel"
                        required
                        placeholder="0912 345 678"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 focus:border-[#285c9a] focus:outline-none focus:ring-2 focus:ring-[#285c9a]/15"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Email nhận file CAD/PDF
                      </label>
                      <input
                        type="email"
                        placeholder="email@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 focus:border-[#285c9a] focus:outline-none focus:ring-2 focus:ring-[#285c9a]/15"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Ghi chú thêm về công trình (tùy chọn)
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Ví dụ: Nhà đang chuẩn bị đổ móng tại Hà Nội, muốn tư vấn thêm phương án hố Pit nông..."
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 focus:border-[#285c9a] focus:outline-none focus:ring-2 focus:ring-[#285c9a]/15"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
                    <p className="text-xs text-slate-500">
                      Thông số kỹ thuật bạn vừa chọn sẽ tự động được đính kèm vào yêu cầu.
                    </p>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#0d1f35] hover:bg-[#19375a] text-white text-sm font-bold shadow-sm transition-colors disabled:opacity-60"
                    >
                      {submitting ? (
                        <>
                          <Loader2 size={16} className="animate-spin" />
                          Đang gửi...
                        </>
                      ) : (
                        <>
                          <Send size={16} />
                          Nhận bộ bản vẽ đầy đủ
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </section>
          </div>
        </div>
      </main>

      {/* ZOOM MODAL */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          onClick={() => setZoomOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Phóng to bản vẽ kỹ thuật thang máy"
        >
          <div
            className="relative w-full max-w-6xl bg-white rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 bg-slate-50">
              <div className="text-sm font-bold text-slate-800">
                Bản vẽ kỹ thuật {specs.modelCode} — {specs.outerWidth}×{specs.outerDepth}mm
              </div>
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors"
                aria-label="Đóng"
              >
                <X size={20} />
              </button>
            </div>
            <div className="overflow-y-auto p-4 sm:p-6 bg-slate-100">
              <div className="max-w-5xl mx-auto shadow-lg rounded-lg overflow-hidden bg-white">
                <ElevatorDrawingSheet input={input} specs={specs} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
