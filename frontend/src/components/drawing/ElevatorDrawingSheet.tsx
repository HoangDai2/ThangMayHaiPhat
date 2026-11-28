"use client";

import React from 'react';
import { ElevatorDrawingInput, ElevatorDrawingSpecs } from '../../lib/elevatorDrawingCalculator';

interface ElevatorDrawingSheetProps {
  input: ElevatorDrawingInput;
  specs: ElevatorDrawingSpecs;
  className?: string;
}

export default function ElevatorDrawingSheet({
  input,
  specs,
  className = '',
}: ElevatorDrawingSheetProps) {
  // --- 1. MẶT BẰNG HỐ THANG (Plan View) ---
  const planMaxBox = 245;
  const planScale = Math.min(planMaxBox / specs.outerWidth, planMaxBox / specs.outerDepth);
  const outerW = specs.outerWidth * planScale;
  const outerD = specs.outerDepth * planScale;
  const clearW = specs.clearWidth * planScale;
  const clearD = specs.clearDepth * planScale;
  const cabW = specs.cabinWidth * planScale;
  const cabD = specs.cabinDepth * planScale;
  const doorW = specs.doorWidth * planScale;

  const planCenterX = 285;
  const planCenterY = 268;
  const outerX = planCenterX - outerW / 2;
  const outerY = planCenterY - outerD / 2;
  const clearX = planCenterX - clearW / 2;
  const clearY = planCenterY - clearD / 2;

  const doorZoneH = 18;
  const cabX = planCenterX - cabW / 2;
  const cabY = clearY + clearD - doorZoneH - cabD - 6;

  // Đối trọng phía sau Cabin
  const cwtW = Math.min(cabW * 0.72, clearW * 0.6);
  const cwtD = Math.max(14, (cabY - clearY) * 0.36);
  const cwtX = planCenterX - cwtW / 2;
  const cwtY = clearY + Math.max(8, (cabY - clearY - cwtD) * 0.42);

  const doorX = planCenterX - doorW / 2;
  const doorY = clearY + clearD - 6;

  // --- 2. MẶT CẮT ĐỨNG / KẾT CẤU MẶT TRƯỚC (Vertical Section) ---
  const secX = 705;
  const secWidth = 104;
  const secTopY = 170;
  const secBottomY = 1065;
  const availableSecH = secBottomY - secTopY;

  const floorCount = Math.max(1, specs.stops - 1);
  const normalizedFloors = Array.from({ length: floorCount }, (_, i) =>
    Math.max(2200, Math.min(6000, Number(input.floorHeights[i]) || 3300))
  );

  const totalMm = specs.totalHeight || specs.pitDepth + floorCount * 3300 + specs.ohHeight;
  const secScale = availableSecH / totalMm;

  const pitH = Math.max(28, specs.pitDepth * secScale);
  const ohH = Math.max(58, specs.ohHeight * secScale);
  const remainingH = availableSecH - pitH - ohH;
  const rawTravel = normalizedFloors.reduce((a, b) => a + b, 0);

  const floorRects: {
    index: number;
    label: string;
    heightMm: number;
    yTop: number;
    yBottom: number;
    hPx: number;
  }[] = [];

  let cursorY = secBottomY - pitH;
  for (let i = 0; i < normalizedFloors.length; i++) {
    const hMm = normalizedFloors[i];
    const hPx = Math.max(36, (hMm / rawTravel) * remainingH);
    const yTop = cursorY - hPx;
    floorRects.push({
      index: i + 1,
      label: `Tầng ${i + 1}`,
      heightMm: hMm,
      yTop,
      yBottom: cursorY,
      hPx,
    });
    cursorY = yTop;
  }
  const ohTopY = secTopY;
  const ohBottomY = cursorY;

  // Tách OH thành: Tầng cuối (3300mm) + Phòng máy (1200–1300mm)
  const lastFloorMm = specs.ohHeight >= 4500 ? 3300 : Math.max(2400, specs.ohHeight - 1200);
  const machineRoomMm = Math.max(1000, specs.ohHeight - lastFloorMm);
  const machineRoomRatio = machineRoomMm / (lastFloorMm + machineRoomMm);
  const machineRoomPx = Math.max(36, ohH * machineRoomRatio);
  const bedY = ohTopY + machineRoomPx;

  // Khung cửa tầng minh họa trên mặt cắt đứng (tỷ lệ theo doorWidth / outerWidth và 2100 / 2300)
  const renderLandingDoorFrame = (floorBottomY: number, lintelY: number) => {
    const outerDoorW = Math.max(40, Math.min(secWidth - 20, (specs.doorWidth / specs.outerWidth) * secWidth + 6));
    const innerDoorW = outerDoorW - 6;
    const lintelH = Math.max(24, floorBottomY - lintelY);
    const doorOuterH = lintelH * (2150 / 2300);
    const doorInnerH = lintelH * (2100 / 2300);
    const dx = secX + (secWidth - outerDoorW) / 2;
    const dy = floorBottomY - doorOuterH;
    const ix = dx + 3;
    const iy = floorBottomY - doorInnerH;

    return (
      <g>
        {/* Khuôn bao cửa tầng */}
        <rect
          x={dx}
          y={dy}
          width={outerDoorW}
          height={doorOuterH}
          fill="#f1f5f9"
          stroke="#334155"
          strokeWidth="1"
        />
        {/* Cánh cửa tầng */}
        <rect
          x={ix}
          y={iy}
          width={innerDoorW}
          height={doorInnerH}
          fill="#ffffff"
          stroke="#475569"
          strokeWidth="0.9"
        />
        {/* Đường chia cánh cửa (Mở tim CO ở giữa / Mở lùa SO lệch) */}
        {input.doorType === 'co' ? (
          <line
            x1={secX + secWidth / 2}
            y1={iy}
            x2={secX + secWidth / 2}
            y2={floorBottomY}
            stroke="#475569"
            strokeWidth="0.85"
          />
        ) : (
          <line
            x1={ix + innerDoorW * 0.52}
            y1={iy}
            x2={ix + innerDoorW * 0.52}
            y2={floorBottomY}
            stroke="#64748b"
            strokeWidth="0.8"
            strokeDasharray="3 2"
          />
        )}
      </g>
    );
  };

  // Bảng đặc tính kỹ thuật chung (theo BV CHUẨN Hải Phát)
  const specRows: [string, string][] = [
    ['Loại thang', 'Tải khách'],
    ['Hiệu thang', specs.brandCode],
    ['Số lượng', '01 thang'],
    ['Tải trọng', `${specs.loadKg} kg (${specs.persons} người)`],
    ['Tốc độ', specs.speed],
    ['Hệ điều khiển', specs.controlSystem],
    ['Số điểm dừng', `0${specs.stops} stops (Hành trình thực tế)`],
    ['Kích thước hố (AH×BH)', `${specs.outerWidth} × ${specs.outerDepth} mm`],
    ['Lọt lòng hố', `${specs.clearWidth} × ${specs.clearDepth} mm`],
    ['Kích thước Cabin (AA×BB)', `W${specs.cabinWidth} × D${specs.cabinDepth} × H${specs.cabinHeight} mm`],
    ['Kích thước cửa', specs.doorTypeLabel],
    ['Động cơ máy kéo', specs.tractionMachine],
    ['Nguồn điện', `${specs.powerSupply}`],
    ['Hố Pit / OH', `PIT ${specs.pitDepth} mm / OH ${specs.ohHeight} mm`],
  ];

  return (
    <div className={`bg-white select-none ${className}`}>
      <svg
        viewBox="0 0 1060 1400"
        className="w-full h-auto block font-sans"
        role="img"
        aria-label={`Bản vẽ kỹ thuật thang máy ${specs.modelCode}`}
      >
        <defs>
          <pattern id="wallHatch" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="8" stroke="#94a3b8" strokeWidth="1.2" />
          </pattern>
          <marker id="arrowStart" markerWidth="6" markerHeight="6" refX="1" refY="3" orient="auto">
            <path d="M6,0 L0,3 L6,6" fill="none" stroke="#1e293b" strokeWidth="1" />
          </marker>
          <marker id="arrowEnd" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
            <path d="M0,0 L6,3 L0,6" fill="none" stroke="#1e293b" strokeWidth="1" />
          </marker>
        </defs>

        {/* Khung viền bản vẽ */}
        <rect x="24" y="24" width="1012" height="1352" fill="#ffffff" stroke="#0f172a" strokeWidth="2" />
        <rect x="32" y="32" width="996" height="1336" fill="none" stroke="#334155" strokeWidth="0.8" />

        {/* Tiêu đề các phần */}
        <text x="285" y="72" textAnchor="middle" fontSize="15.5" fontWeight="700" fill="#0f172a" letterSpacing="0.8">
          MẶT BẰNG BỐ TRÍ HỐ THANG
        </text>
        <line x1="150" y1="80" x2="420" y2="80" stroke="#cbd5e1" strokeWidth="1" />

        <text x="775" y="72" textAnchor="middle" fontSize="15.5" fontWeight="700" fill="#0f172a" letterSpacing="0.8">
          {input.elevatorType === 'thang_kinh'
            ? 'KẾT CẤU MẶT TRƯỚC KHUNG THANG'
            : 'MẶT CẮT ĐỨNG HỐ THANG'}
        </text>
        <line x1="635" y1="80" x2="915" y2="80" stroke="#cbd5e1" strokeWidth="1" />

        {/* ================= 1. MẶT BẰNG HỐ THANG ================= */}
        {/* Trục tim cabin & tim cửa */}
        <line
          x1={planCenterX}
          y1={outerY - 12}
          x2={planCenterX}
          y2={outerY + outerD + 12}
          stroke="#dc2626"
          strokeWidth="0.7"
          strokeDasharray="8 4 2 4"
        />
        <line
          x1={outerX - 12}
          y1={cabY + cabD / 2}
          x2={outerX + outerW + 12}
          y2={cabY + cabD / 2}
          stroke="#dc2626"
          strokeWidth="0.7"
          strokeDasharray="8 4 2 4"
        />

        {/* Vách hố / Khung thép V120 */}
        <rect
          x={outerX}
          y={outerY}
          width={outerW}
          height={outerD}
          fill={input.elevatorType === 'thang_xay' ? 'url(#wallHatch)' : '#f8fafc'}
          stroke="#0f172a"
          strokeWidth="1.8"
        />
        <rect
          x={clearX}
          y={clearY}
          width={clearW}
          height={clearD}
          fill="#ffffff"
          stroke="#0f172a"
          strokeWidth="1.2"
        />

        {/* Cột V120 góc nếu là thang kính khung thép */}
        {input.elevatorType === 'thang_kinh' &&
          [
            [outerX, outerY],
            [outerX + outerW - 9, outerY],
            [outerX, outerY + outerD - 9],
            [outerX + outerW - 9, outerY + outerD - 9],
          ].map(([cx, cy], idx) => (
            <rect key={idx} x={cx} y={cy} width="9" height="9" fill="#1e293b" />
          ))}

        {/* Đối trọng & Ray ĐT 8K */}
        <rect x={cwtX} y={cwtY} width={cwtW} height={cwtD} fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.2" />
        <rect x={cwtX - 7} y={cwtY + cwtD / 2 - 4} width="6" height="8" fill="#475569" />
        <rect x={cwtX + cwtW + 1} y={cwtY + cwtD / 2 - 4} width="6" height="8" fill="#475569" />
        <text x={planCenterX} y={cwtY + cwtD / 2 + 3} textAnchor="middle" fontSize="8" fontWeight="700" fill="#0f172a">
          ĐỐI TRỌNG (Ray ĐT 8K)
        </text>

        {/* Ray Cabin 8K (Trái & Phải) */}
        <rect x={cabX - 10} y={cabY + cabD / 2 - 5} width="8" height="10" fill="#334155" />
        <rect x={cabX + cabW + 2} y={cabY + cabD / 2 - 5} width="8" height="10" fill="#334155" />

        {/* Cabin (AA × BB) */}
        <rect x={cabX} y={cabY} width={cabW} height={cabD} fill="#ffffff" stroke="#0f172a" strokeWidth="1.8" />
        <rect x={cabX + 4} y={cabY + 4} width={cabW - 8} height={cabD - 8} fill="none" stroke="#94a3b8" strokeWidth="0.8" />
        <line x1={cabX + 4} y1={cabY + 4} x2={cabX + cabW - 4} y2={cabY + cabD - 4} stroke="#cbd5e1" strokeWidth="0.7" strokeDasharray="4 3" />
        <line x1={cabX + cabW - 4} y1={cabY + 4} x2={cabX + 4} y2={cabY + cabD - 4} stroke="#cbd5e1" strokeWidth="0.7" strokeDasharray="4 3" />

        <text x={planCenterX} y={cabY + cabD / 2 - 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="#0f172a">
          CABIN (AA × BB)
        </text>
        <text x={planCenterX} y={cabY + cabD / 2 + 10} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#285c9a">
          {specs.cabinWidth} × {specs.cabinDepth}
        </text>

        {/* Cửa tầng (CO / SO) */}
        <rect x={doorX} y={doorY - 6} width={doorW} height="12" fill="#ffffff" stroke="#0f172a" strokeWidth="1.2" />
        {input.doorType === 'co' ? (
          <>
            <line x1={planCenterX} y1={doorY - 6} x2={planCenterX} y2={doorY + 6} stroke="#0f172a" strokeWidth="1.2" />
            <text x={planCenterX - doorW * 0.25} y={doorY + 2.5} textAnchor="middle" fontSize="8" fill="#0f172a">
              ←
            </text>
            <text x={planCenterX + doorW * 0.25} y={doorY + 2.5} textAnchor="middle" fontSize="8" fill="#0f172a">
              →
            </text>
          </>
        ) : (
          <text x={planCenterX} y={doorY + 2.5} textAnchor="middle" fontSize="8" fill="#0f172a">
            → →
          </text>
        )}

        {/* Kích thước AH (Top) */}
        <line x1={outerX} y1={outerY - 34} x2={outerX} y2={outerY - 6} stroke="#64748b" strokeWidth="0.8" />
        <line x1={outerX + outerW} y1={outerY - 34} x2={outerX + outerW} y2={outerY - 6} stroke="#64748b" strokeWidth="0.8" />
        <line
          x1={outerX + 2}
          y1={outerY - 26}
          x2={outerX + outerW - 2}
          y2={outerY - 26}
          stroke="#1e293b"
          strokeWidth="1"
          markerStart="url(#arrowStart)"
          markerEnd="url(#arrowEnd)"
        />
        <text x={planCenterX} y={outerY - 32} textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a">
          AH = {specs.outerWidth} mm
        </text>

        {/* Kích thước BH (Left) */}
        <line x1={outerX - 36} y1={outerY} x2={outerX - 6} y2={outerY} stroke="#64748b" strokeWidth="0.8" />
        <line x1={outerX - 36} y1={outerY + outerD} x2={outerX - 6} y2={outerY + outerD} stroke="#64748b" strokeWidth="0.8" />
        <line
          x1={outerX - 28}
          y1={outerY + 2}
          x2={outerX - 28}
          y2={outerY + outerD - 2}
          stroke="#1e293b"
          strokeWidth="1"
          markerStart="url(#arrowStart)"
          markerEnd="url(#arrowEnd)"
        />
        <text
          x={outerX - 36}
          y={planCenterY}
          textAnchor="middle"
          fontSize="11"
          fontWeight="700"
          fill="#0f172a"
          transform={`rotate(-90 ${outerX - 36} ${planCenterY})`}
        >
          BH = {specs.outerDepth} mm
        </text>

        {/* Kích thước Cửa (Bottom) */}
        <line x1={doorX} y1={outerY + outerD + 6} x2={doorX} y2={outerY + outerD + 30} stroke="#64748b" strokeWidth="0.8" />
        <line x1={doorX + doorW} y1={outerY + outerD + 6} x2={doorX + doorW} y2={outerY + outerD + 30} stroke="#64748b" strokeWidth="0.8" />
        <line
          x1={doorX + 2}
          y1={outerY + outerD + 22}
          x2={doorX + doorW - 2}
          y2={outerY + outerD + 22}
          stroke="#1e293b"
          strokeWidth="1"
          markerStart="url(#arrowStart)"
          markerEnd="url(#arrowEnd)"
        />
        <text x={planCenterX} y={outerY + outerD + 38} textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a">
          Cửa {input.doorType.toUpperCase()} {specs.doorWidth} × {specs.doorHeight} mm
        </text>

        {/* Ghi chú Mặt bằng */}
        <g transform="translate(68, 462)">
          <text x="0" y="0" fontSize="9.5" fontWeight="700" fill="#334155">
            GHI CHÚ KẾT CẤU:
          </text>
          <text x="0" y="16" fontSize="9.2" fill="#475569">
            • {specs.structureSpec}
          </text>
          <text x="0" y="32" fontSize="9.2" fill="#475569">
            • Sai lệch chiều rộng từ trục đối xứng: +40 / -20 mm · Độ thẳng đứng: ≤ 10 mm
          </text>
        </g>

        {/* ================= 2. BẢNG ĐẶC TÍNH KỸ THUẬT CHUNG ================= */}
        <g transform="translate(60, 526)">
          <text x="230" y="0" textAnchor="middle" fontSize="14.5" fontWeight="700" fill="#0f172a" letterSpacing="0.5">
            BẢNG ĐẶC TÍNH KỸ THUẬT CHUNG
          </text>
          <rect x="0" y="12" width="460" height={specRows.length * 33} fill="#ffffff" stroke="#0f172a" strokeWidth="1.2" />
          <line x1="178" y1="12" x2="178" y2={12 + specRows.length * 33} stroke="#94a3b8" strokeWidth="1" />
          {specRows.map(([label, val], idx) => {
            const rowY = 12 + idx * 33;
            return (
              <g key={label}>
                {idx > 0 && <line x1="0" y1={rowY} x2="460" y2={rowY} stroke="#cbd5e1" strokeWidth="0.8" />}
                <rect x="1" y={rowY + 1} width="176" height="31" fill={idx % 2 === 0 ? '#f8fafc' : '#ffffff'} />
                <text x="10" y={rowY + 20} fontSize="10.8" fontWeight="600" fill="#334155">
                  {label}
                </text>
                <text x="188" y={rowY + 20} fontSize="10.8" fontWeight="700" fill="#0f172a">
                  {val}
                </text>
              </g>
            );
          })}
        </g>

        {/* ================= 3. MẶT CẮT ĐỨNG / KẾT CẤU MẶT TRƯỚC ================= */}
        {input.elevatorType === 'thang_kinh' ? (
          <>
            {/* 1. Hố PIT bê tông (đúng mẫu thangkinh.pdf: tường bao kép nét đứt + gờ bê tông dưới sàn Tầng 1) */}
            <rect x={secX - 18} y={secBottomY - pitH} width={secWidth + 36} height={pitH + 12} fill="#f8fafc" stroke="none" />
            {/* Viền ngoài tường hố PIT (nét đứt) */}
            <polyline
              points={`${secX - 18},${secBottomY - pitH} ${secX - 18},${secBottomY + 12} ${secX + secWidth + 18},${secBottomY + 12} ${secX + secWidth + 18},${secBottomY - pitH}`}
              fill="none"
              stroke="#334155"
              strokeWidth="1"
              strokeDasharray="5 4"
            />
            {/* Viền trong lòng hố PIT (nét đứt) */}
            <polyline
              points={`${secX - 4},${secBottomY - pitH} ${secX - 4},${secBottomY} ${secX + secWidth + 4},${secBottomY} ${secX + secWidth + 4},${secBottomY - pitH}`}
              fill="none"
              stroke="#334155"
              strokeWidth="1"
              strokeDasharray="5 4"
            />
            {/* 2 đường nét đứt gờ bê tông ngay dưới cốt Tầng 1 */}
            <line x1={secX + 7} y1={secBottomY - pitH + 5} x2={secX + secWidth - 7} y2={secBottomY - pitH + 5} stroke="#475569" strokeWidth="0.9" strokeDasharray="4 3" />
            <line x1={secX + 7} y1={secBottomY - pitH + 10} x2={secX + secWidth - 7} y2={secBottomY - pitH + 10} stroke="#475569" strokeWidth="0.9" strokeDasharray="4 3" />

            {/* 2 cột thép V120 chấn: nét liền từ Tầng 1 lên đỉnh OH */}
            <rect x={secX} y={secTopY} width="7" height={availableSecH - pitH} fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.3" />
            <rect x={secX + secWidth - 7} y={secTopY} width="7" height={availableSecH - pitH} fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.3" />

            {/* 2 cột thép V120 chấn bên trong hố PIT (nét đứt khuất sau thành PIT + bản mã chân cột) */}
            <rect
              x={secX}
              y={secBottomY - pitH}
              width="7"
              height={pitH}
              fill="#e2e8f0"
              stroke="#0f172a"
              strokeWidth="1.1"
              strokeDasharray="4 3"
            />
            <rect
              x={secX + secWidth - 7}
              y={secBottomY - pitH}
              width="7"
              height={pitH}
              fill="#e2e8f0"
              stroke="#0f172a"
              strokeWidth="1.1"
              strokeDasharray="4 3"
            />
            {/* Bản mã chân cột ở đáy PIT */}
            <rect x={secX - 2} y={secBottomY - 4} width="11" height="4" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.9" />
            <rect x={secX + secWidth - 9} y={secBottomY - 4} width="11" height="4" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.9" />

            {/* Khung đỉnh THÉP V120 & BỆ MÁY C200*4 (Sàn phòng máy) */}
            <rect x={secX} y={secTopY} width={secWidth} height="6" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.2" />
            <line
              x1={secX - 58}
              y1={bedY}
              x2={secX + secWidth + 32}
              y2={bedY}
              stroke="#0f172a"
              strokeWidth="1.1"
              strokeDasharray="8 4 2 4"
            />
            <text x={secX - 62} y={bedY + 4} textAnchor="end" fontSize="9" fontWeight="700" fill="#285c9a">
              Đặt máy
            </text>
            <rect x={secX} y={bedY - 4} width={secWidth} height="8" fill="#94a3b8" stroke="#0f172a" strokeWidth="1.2" />

            {/* Kích thước Phòng máy (1200-1300) bên trái */}
            <line x1={secX - 48} y1={secTopY} x2={secX - 48} y2={bedY} stroke="#1e293b" strokeWidth="0.9" markerStart="url(#arrowStart)" markerEnd="url(#arrowEnd)" />
            <text x={secX - 52} y={(secTopY + bedY) / 2 + 3} textAnchor="end" fontSize="9.2" fontWeight="700" fill="#285c9a">
              {machineRoomMm}
            </text>

            {/* Khoang Tầng cuối (từ Tầng N lên đến Bệ máy: 3300mm) */}
            {(() => {
              const topFloorH = ohBottomY - bedY;
              const lintelRatio = Math.min(0.74, 2300 / lastFloorMm);
              const lintelY = ohBottomY - topFloorH * lintelRatio;
              return (
                <g>
                  {renderLandingDoorFrame(ohBottomY, lintelY)}
                  <rect x={secX + 7} y={lintelY - 2.5} width={secWidth - 14} height="5" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.9" />
                  <line
                    x1={secX + 7}
                    y1={(ohBottomY + lintelY) / 2}
                    x2={secX + secWidth - 7}
                    y2={(ohBottomY + lintelY) / 2}
                    stroke="#64748b"
                    strokeWidth="0.9"
                    strokeDasharray="4 3"
                  />
                  {/* Kích thước 2300mm cửa tầng cuối */}
                  <line x1={secX - 18} y1={lintelY} x2={secX - 18} y2={ohBottomY} stroke="#475569" strokeWidth="0.8" markerStart="url(#arrowStart)" markerEnd="url(#arrowEnd)" />
                  <text x={secX - 22} y={(lintelY + ohBottomY) / 2 + 3} textAnchor="end" fontSize="8.2" fontWeight="600" fill="#475569">
                    2300
                  </text>
                  {/* Kích thước chiều cao Tầng cuối (3300mm) */}
                  <line x1={secX - 48} y1={bedY} x2={secX - 48} y2={ohBottomY} stroke="#1e293b" strokeWidth="0.9" markerStart="url(#arrowStart)" markerEnd="url(#arrowEnd)" />
                  <text x={secX - 52} y={(bedY + ohBottomY) / 2 + 3} textAnchor="end" fontSize="9.2" fontWeight="700" fill="#0f172a">
                    {lastFloorMm}
                  </text>
                </g>
              );
            })()}

            {/* Các tầng: cách nhau bằng nét đứt, dầm C120*40 tại cửa (2300mm) */}
            {floorRects.map((f, idx) => {
              const lintelRatio = Math.min(0.74, 2300 / f.heightMm);
              const lintelY = f.yBottom - f.hPx * lintelRatio;
              const isGround = idx === 0;
              return (
                <g key={f.index}>
                  {/* Đường sàn tầng: Tầng 1 nét liền (cốt 0.000), các tầng trên nét đứt */}
                  <line
                    x1={secX - 58}
                    y1={f.yBottom}
                    x2={secX + secWidth + 32}
                    y2={f.yBottom}
                    stroke="#0f172a"
                    strokeWidth={isGround ? '1.6' : '1.1'}
                    strokeDasharray={isGround ? undefined : '8 4 2 4'}
                  />
                  <text x={secX - 62} y={f.yBottom + 4} textAnchor="end" fontSize="9.5" fontWeight="700" fill="#0f172a">
                    {f.label}
                  </text>

                  {/* Khung cửa tầng */}
                  {renderLandingDoorFrame(f.yBottom, lintelY)}

                  {/* Dầm sàn THÉP C120*40 */}
                  <rect x={secX + 7} y={f.yBottom - 4} width={secWidth - 14} height="5" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.9" />

                  {/* Dầm lanh tô cửa 2300mm THÉP C120*40 */}
                  <rect x={secX + 7} y={lintelY - 2.5} width={secWidth - 14} height="5" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.9" />

                  {/* Giằng giữa tầng nét đứt */}
                  <line
                    x1={secX + 7}
                    y1={(f.yBottom + lintelY) / 2}
                    x2={secX + secWidth - 7}
                    y2={(f.yBottom + lintelY) / 2}
                    stroke="#64748b"
                    strokeWidth="0.9"
                    strokeDasharray="4 3"
                  />

                  {/* Kích thước 2300mm cửa tầng (bên trái gần cột) */}
                  <line x1={secX - 18} y1={lintelY} x2={secX - 18} y2={f.yBottom} stroke="#475569" strokeWidth="0.8" markerStart="url(#arrowStart)" markerEnd="url(#arrowEnd)" />
                  <text x={secX - 22} y={(lintelY + f.yBottom) / 2 + 3} textAnchor="end" fontSize="8.2" fontWeight="600" fill="#475569">
                    2300
                  </text>

                  {/* Chiều cao tầng (bên trái ngoài cùng) */}
                  <line x1={secX - 48} y1={f.yTop} x2={secX - 48} y2={f.yBottom} stroke="#1e293b" strokeWidth="0.9" markerStart="url(#arrowStart)" markerEnd="url(#arrowEnd)" />
                  <text x={secX - 52} y={(f.yTop + f.yBottom) / 2 + 3} textAnchor="end" fontSize="9.2" fontWeight="700" fill="#0f172a">
                    {f.heightMm}
                  </text>
                </g>
              );
            })}

            {/* Tầng cuối (Stop trên cùng) - nét đứt */}
            <line
              x1={secX - 58}
              y1={ohBottomY}
              x2={secX + secWidth + 32}
              y2={ohBottomY}
              stroke="#0f172a"
              strokeWidth="1.1"
              strokeDasharray="8 4 2 4"
            />
            <text x={secX - 62} y={ohBottomY + 4} textAnchor="end" fontSize="9.5" fontWeight="700" fill="#0f172a">
              Tầng {specs.stops}
            </text>
            <rect x={secX + 7} y={ohBottomY - 4} width={secWidth - 14} height="5" fill="#cbd5e1" stroke="#0f172a" strokeWidth="0.9" />

            {/* Kích thước PIT bên trái (gạch chéo CAD 45° giống thangkinh.pdf) */}
            <line x1={secX - 38} y1={secBottomY} x2={secX - 4} y2={secBottomY} stroke="#64748b" strokeWidth="0.8" />
            <line x1={secX - 32} y1={secBottomY - pitH} x2={secX - 32} y2={secBottomY} stroke="#0f172a" strokeWidth="0.9" />
            <line x1={secX - 35} y1={secBottomY - pitH + 3} x2={secX - 29} y2={secBottomY - pitH - 3} stroke="#0f172a" strokeWidth="1" />
            <line x1={secX - 35} y1={secBottomY + 3} x2={secX - 29} y2={secBottomY - 3} stroke="#0f172a" strokeWidth="1" />
            <text
              x={secX - 37}
              y={secBottomY - pitH / 2}
              textAnchor="middle"
              fontSize="9.2"
              fontWeight="700"
              fill="#0f172a"
              transform={`rotate(-90 ${secX - 37} ${secBottomY - pitH / 2})`}
            >
              {specs.pitDepth}
            </text>

            {/* Kích thước AH ở đáy hố PIT (gạch chéo CAD 45°) */}
            <line x1={secX} y1={secBottomY + 12} x2={secX} y2={secBottomY + 30} stroke="#64748b" strokeWidth="0.8" />
            <line x1={secX + secWidth} y1={secBottomY + 12} x2={secX + secWidth} y2={secBottomY + 30} stroke="#64748b" strokeWidth="0.8" />
            <line x1={secX} y1={secBottomY + 24} x2={secX + secWidth} y2={secBottomY + 24} stroke="#0f172a" strokeWidth="0.9" />
            <line x1={secX - 3} y1={secBottomY + 27} x2={secX + 3} y2={secBottomY + 21} stroke="#0f172a" strokeWidth="1" />
            <line x1={secX + secWidth - 3} y1={secBottomY + 27} x2={secX + secWidth + 3} y2={secBottomY + 21} stroke="#0f172a" strokeWidth="1" />
            <text x={secX + secWidth / 2} y={secBottomY + 36} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#0f172a">
              {specs.outerWidth}
            </text>

            {/* Chú thích vật liệu thép bên phải (Đúng kiểu đường kéo CAD trong bản vẽ mẫu) */}
            <g fontSize="8.8" fontWeight="700" fill="#0f172a">
              {/* 1. THÉP V120 (thanh đỉnh: kéo xuống rồi rẽ phải) */}
              <polyline
                points={`${secX + secWidth / 2},${secTopY + 3} ${secX + secWidth / 2},${secTopY + 18} ${secX + secWidth + 24},${secTopY + 18}`}
                fill="none"
                stroke="#334155"
                strokeWidth="0.9"
              />
              <text x={secX + secWidth + 28} y={secTopY + 21}>THÉP V120</text>

              {/* 2. BỆ MÁY C200*4 (kéo lên rồi rẽ phải) */}
              <polyline
                points={`${secX + secWidth / 2},${bedY} ${secX + secWidth / 2},${bedY - 16} ${secX + secWidth + 24},${bedY - 16}`}
                fill="none"
                stroke="#334155"
                strokeWidth="0.9"
              />
              <text x={secX + secWidth + 28} y={bedY - 13}>BỆ MÁY C200*4</text>

              {/* Tầng cuối: THÉP C120*40 / GIẰNG GIỮA TẦNG & THÉP V120 CHẤN */}
              {(() => {
                const topFloorH = ohBottomY - bedY;
                const lintelRatio = Math.min(0.74, 2300 / lastFloorMm);
                const lintelY = ohBottomY - topFloorH * lintelRatio;
                const leaderY = lintelY + 14;
                const colY = (ohBottomY + lintelY) / 2 + 12;
                return (
                  <g>
                    <polyline
                      points={`${secX + secWidth / 2},${lintelY} ${secX + secWidth / 2},${leaderY} ${secX + secWidth + 112},${leaderY}`}
                      fill="none"
                      stroke="#334155"
                      strokeWidth="0.85"
                    />
                    <text x={secX + secWidth + 28} y={leaderY - 4}>THÉP C120*40</text>
                    <text x={secX + secWidth + 28} y={leaderY + 10.5}>GIẰNG GIỮA TẦNG</text>
                    <line
                      x1={secX + 3.5}
                      y1={colY}
                      x2={secX + secWidth + 24}
                      y2={colY}
                      stroke="#334155"
                      strokeWidth="0.85"
                    />
                    <text x={secX + secWidth + 28} y={colY + 3}>THÉP V120 CHẤN</text>
                  </g>
                );
              })()}

              {/* 3. THÉP C120*40 / GIẰNG GIỮA TẦNG & THÉP V120 CHẤN cho từng tầng */}
              {floorRects.map((f) => {
                const lintelRatio = Math.min(0.74, 2300 / f.heightMm);
                const lintelY = f.yBottom - f.hPx * lintelRatio;
                const leaderY = lintelY + 14;
                const colY = (f.yBottom + lintelY) / 2 + 12;
                return (
                  <g key={`callout-${f.index}`}>
                    {/* THÉP C120*40 + GIẰNG GIỮA TẦNG */}
                    <polyline
                      points={`${secX + secWidth / 2},${lintelY} ${secX + secWidth / 2},${leaderY} ${secX + secWidth + 112},${leaderY}`}
                      fill="none"
                      stroke="#334155"
                      strokeWidth="0.85"
                    />
                    <text x={secX + secWidth + 28} y={leaderY - 4}>THÉP C120*40</text>
                    <text x={secX + secWidth + 28} y={leaderY + 10.5}>GIẰNG GIỮA TẦNG</text>

                    {/* THÉP V120 CHẤN kéo ngang từ cột trái */}
                    <line
                      x1={secX + 3.5}
                      y1={colY}
                      x2={secX + secWidth + 24}
                      y2={colY}
                      stroke="#334155"
                      strokeWidth="0.85"
                    />
                    <text x={secX + secWidth + 28} y={colY + 3}>THÉP V120 CHẤN</text>
                  </g>
                );
              })}
            </g>
          </>
        ) : (
          <>
            {/* Giếng thang xây bê tông */}
            <rect x={secX} y={secTopY} width={secWidth} height={availableSecH} fill="#ffffff" stroke="#0f172a" strokeWidth="1.8" />

            {/* Hố PIT */}
            <rect x={secX} y={secBottomY - pitH} width={secWidth} height={pitH} fill="#f1f5f9" stroke="#0f172a" strokeWidth="1.2" />
            <text x={secX + secWidth / 2} y={secBottomY - pitH / 2 + 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="#334155">
              PIT
            </text>

            {/* Vùng OH / Đặt máy */}
            <rect x={secX} y={ohTopY} width={secWidth} height={ohBottomY - ohTopY} fill="#f8fafc" stroke="#0f172a" strokeWidth="1.2" />
            <text x={secX + secWidth / 2} y={(ohTopY + ohBottomY) / 2 - 3} textAnchor="middle" fontSize="10" fontWeight="700" fill="#0f172a">
              VỊ TRÍ ĐẶT MÁY
            </text>
            <text x={secX + secWidth / 2} y={(ohTopY + ohBottomY) / 2 + 11} textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#285c9a">
              (OH)
            </text>

            {/* Các tầng: cách nhau bằng nét đứt */}
            {floorRects.map((f, idx) => {
              const doorBoxH = Math.min(f.hPx * 0.62, 54);
              const doorBoxW = 46;
              const isGround = idx === 0;
              return (
                <g key={f.index}>
                  <line
                    x1={secX - 24}
                    y1={f.yBottom}
                    x2={secX + secWidth + 16}
                    y2={f.yBottom}
                    stroke="#0f172a"
                    strokeWidth={isGround ? '1.6' : '1.1'}
                    strokeDasharray={isGround ? undefined : '8 4 2 4'}
                  />
                  <text x={secX - 30} y={f.yBottom + 4} textAnchor="end" fontSize="10" fontWeight="700" fill="#0f172a">
                    {f.label}
                  </text>
                  <rect
                    x={secX + (secWidth - doorBoxW) / 2}
                    y={f.yBottom - doorBoxH}
                    width={doorBoxW}
                    height={doorBoxH}
                    fill="#ffffff"
                    stroke="#334155"
                    strokeWidth="1"
                  />
                  <line x1={secX + secWidth + 24} y1={f.yTop} x2={secX + secWidth + 24} y2={f.yBottom} stroke="#1e293b" strokeWidth="0.9" markerStart="url(#arrowStart)" markerEnd="url(#arrowEnd)" />
                  <text x={secX + secWidth + 36} y={(f.yTop + f.yBottom) / 2 + 4} fontSize="10" fontWeight="700" fill="#0f172a">
                    {f.heightMm}
                  </text>
                </g>
              );
            })}

            {/* Tầng cuối (Stop trên cùng) - nét đứt */}
            <line
              x1={secX - 24}
              y1={ohBottomY}
              x2={secX + secWidth + 16}
              y2={ohBottomY}
              stroke="#0f172a"
              strokeWidth="1.1"
              strokeDasharray="8 4 2 4"
            />
            <text x={secX - 30} y={ohBottomY + 4} textAnchor="end" fontSize="10" fontWeight="700" fill="#0f172a">
              Tầng {specs.stops}
            </text>
            <rect
              x={secX + (secWidth - 46) / 2}
              y={ohBottomY - Math.min(ohH * 0.52, 50)}
              width="46"
              height={Math.min(ohH * 0.52, 50)}
              fill="#ffffff"
              stroke="#334155"
              strokeWidth="1"
            />

            {/* Kích thước OH & PIT */}
            <line x1={secX + secWidth + 24} y1={ohTopY} x2={secX + secWidth + 24} y2={ohBottomY} stroke="#1e293b" strokeWidth="0.9" markerStart="url(#arrowStart)" markerEnd="url(#arrowEnd)" />
            <text x={secX + secWidth + 36} y={(ohTopY + ohBottomY) / 2 + 4} fontSize="10" fontWeight="700" fill="#285c9a">
              OH {specs.ohHeight}
            </text>

            <line x1={secX + secWidth + 24} y1={secBottomY - pitH} x2={secX + secWidth + 24} y2={secBottomY} stroke="#1e293b" strokeWidth="0.9" markerStart="url(#arrowStart)" markerEnd="url(#arrowEnd)" />
            <text x={secX + secWidth + 36} y={secBottomY - pitH / 2 + 4} fontSize="10" fontWeight="700" fill="#285c9a">
              PIT {specs.pitDepth}
            </text>
          </>
        )}

        {/* ================= WATERMARK ================= */}
        <text
          x="530"
          y="640"
          textAnchor="middle"
          fontSize="36"
          fontWeight="800"
          fill="#0f172a"
          fillOpacity="0.045"
          letterSpacing="4"
          transform="rotate(-26 530 640)"
        >
          BẢN XEM TRƯỚC - THANG MÁY HẢI PHÁT
        </text>

        {/* ================= KHUNG TÊN CHUẨN HẢI PHÁT ================= */}
        <g transform="translate(48, 1140)">
          {/* Khung ngoài */}
          <rect x="0" y="0" width="964" height="210" fill="#ffffff" stroke="#0f172a" strokeWidth="1.6" />

          {/* Đường kẻ ngang chính */}
          <line x1="0" y1="100" x2="964" y2="100" stroke="#0f172a" strokeWidth="1.2" />

          {/* Đường kẻ dọc phần trên (y = 0..100) */}
          <line x1="250" y1="0" x2="250" y2="210" stroke="#0f172a" strokeWidth="1.2" />
          <line x1="390" y1="0" x2="390" y2="100" stroke="#0f172a" strokeWidth="1.2" />

          {/* Phần trên - Ô 1: CHỦ ĐẦU TƯ */}
          <text x="125" y="28" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a">
            CHỦ ĐẦU TƯ
          </text>
          <text x="125" y="66" textAnchor="middle" fontSize="11" fontWeight="600" fill="#334155">
            THANG MÁY GIA ĐÌNH
          </text>

          {/* Phần trên - Ô 2: LOGO HẢI PHÁT */}
          <image href="/logo-icon.png" x="284" y="6" width="72" height="72" preserveAspectRatio="xMidYMid meet" />
          <text x="320" y="88" textAnchor="middle" fontSize="9.2" fontWeight="700" fill="#0d2c48" letterSpacing="0.3">
            HAIPHAT ELEVATOR
          </text>
          <line x1="266" y1="91.5" x2="374" y2="91.5" stroke="#0d2c48" strokeWidth="0.9" />
          <line x1="266" y1="94" x2="374" y2="94" stroke="#0d2c48" strokeWidth="0.9" />

          {/* Phần trên - Ô 3: THÔNG TIN CÔNG TY */}
          <text x="677" y="27" textAnchor="middle" fontSize="14.5" fontWeight="700" fill="#0f172a" letterSpacing="0.4">
            CTY TNHH THANG MÁY HẢI PHÁT
          </text>
          <text x="415" y="50" fontSize="10.5" fontWeight="500" fill="#1e293b">
            ĐỊA CHỈ: TẦNG 11, TÒA NHÀ ĐA NĂNG, 169 NGUYỄN NGỌC VŨ
          </text>
          <text x="415" y="69" fontSize="10.5" fontWeight="500" fill="#1e293b">
            TRUNG HÒA, CẦU GIẤY, HÀ NỘI.
          </text>
          <text x="415" y="90" fontSize="10.5" fontWeight="600" fill="#1e293b">
            TEL: 0898.424.666
          </text>
          <text x="655" y="90" fontSize="10.5" fontWeight="600" fill="#1e293b">
            WEBSITE: THANGMAYHAIPHAT.COM
          </text>

          {/* Phần dưới - Cột trái (x = 0..250): ĐỊA CHỈ & XÁC NHẬN KHÁCH HÀNG */}
          <line x1="0" y1="155" x2="250" y2="155" stroke="#0f172a" strokeWidth="1" />
          <text x="125" y="120" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#0f172a">
            ĐỊA CHỈ
          </text>
          <text x="12" y="143" fontSize="10" fill="#334155">
            ĐỊA CHỈ: .........................
          </text>
          <text x="125" y="176" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#0f172a">
            XÁC NHẬN KHÁCH HÀNG
          </text>

          {/* Phần dưới - Cột giữa (x = 250..640): KÝ DUYỆT 4 HÀNG */}
          <line x1="370" y1="100" x2="370" y2="210" stroke="#0f172a" strokeWidth="1" />
          <line x1="555" y1="100" x2="555" y2="210" stroke="#0f172a" strokeWidth="1" />
          <line x1="640" y1="100" x2="640" y2="210" stroke="#0f172a" strokeWidth="1.2" />

          <line x1="250" y1="127.5" x2="640" y2="127.5" stroke="#0f172a" strokeWidth="0.9" />
          <line x1="250" y1="155" x2="640" y2="155" stroke="#0f172a" strokeWidth="0.9" />
          <line x1="250" y1="182.5" x2="640" y2="182.5" stroke="#0f172a" strokeWidth="0.9" />

          <text x="260" y="118" fontSize="10" fontWeight="600" fill="#334155">PGĐ</text>
          <text x="380" y="118" fontSize="10.5" fontWeight="700" fill="#0f172a">HOÀNG LÊ QUANG HÒA</text>

          <text x="260" y="145.5" fontSize="10" fontWeight="600" fill="#334155">THIẾT KẾ</text>
          <text x="380" y="145.5" fontSize="10.5" fontWeight="700" fill="#0f172a">TRẦN CÔNG TÌNH</text>

          <text x="260" y="173" fontSize="10" fontWeight="600" fill="#334155">KIỂM TRA</text>
          <text x="380" y="173" fontSize="10.5" fontWeight="700" fill="#0f172a">NGUYỄN HUY TUYÊN</text>

          <text x="260" y="200.5" fontSize="10" fontWeight="600" fill="#334155">HOÀN THÀNH</text>
          <text x="462" y="200.5" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#0f172a">
            {new Date().toLocaleDateString('vi-VN')}
          </text>

          {/* Phần dưới - Cột phải (x = 640..964): TÊN BẢN VẼ + TM / TỈ LỆ */}
          <line x1="640" y1="175" x2="964" y2="175" stroke="#0f172a" strokeWidth="1" />
          <line x1="721" y1="175" x2="721" y2="210" stroke="#0f172a" strokeWidth="1" />
          <line x1="802" y1="175" x2="802" y2="210" stroke="#0f172a" strokeWidth="1" />
          <line x1="883" y1="175" x2="883" y2="210" stroke="#0f172a" strokeWidth="1" />

          <text x="802" y="122" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0f172a">
            TÊN BẢN VẼ
          </text>
          <text x="802" y="148" textAnchor="middle" fontSize="11" fontWeight="700" fill="#285c9a">
            {specs.elevatorTypeLabel.toUpperCase()}
          </text>
          <text x="802" y="164" textAnchor="middle" fontSize="10" fontWeight="600" fill="#475569">
            {specs.modelCode} · {specs.loadKg} KG
          </text>

          <text x="680.5" y="197" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#0f172a">
            TM
          </text>
          <text x="842.5" y="197" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#0f172a">
            TỈ LỆ
          </text>
        </g>
      </svg>
    </div>
  );
}
