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
  const isGlass = input.elevatorType === 'thang_kinh';
  const cwtPos = input.counterweightPosition ?? 'rear';
  const isSideCwt = cwtPos === 'left' || cwtPos === 'right';
  const isLeftCwt = cwtPos === 'left';

  const planMaxBox = isGlass ? 312 : 284;
  const planScale = Math.min(planMaxBox / specs.outerWidth, planMaxBox / specs.outerDepth);

  // Thang kính: input là kích thước phủ bì khung; Thang xây: input là kích thước thông thủy (tường gạch + cột BTCT vẽ bao ngoài)
  const brickWallPx = isGlass ? 0 : Math.max(19, Math.min(24, 200 * planScale));
  const clearW = specs.clearWidth * planScale;
  const clearD = specs.clearDepth * planScale;
  const outerW = isGlass ? specs.outerWidth * planScale : clearW + brickWallPx * 2;
  const outerD = isGlass ? specs.outerDepth * planScale : clearD + brickWallPx * 2;
  // Độ dày vách khung kính theo đúng tỷ lệ bản vẽ CAD (~2.8% kích thước phủ bì)
  const glassWallT = isGlass ? Math.min(8.5, Math.max(5.5, Math.min(outerW, outerD) * 0.028)) : brickWallPx;

  const cabW = specs.cabinWidth * planScale;
  const cabD = specs.cabinDepth * planScale;

  const planCenterX = 294;
  const planCenterY = 296;
  const outerX = planCenterX - outerW / 2;
  const outerY = planCenterY - outerD / 2;
  const clearX = isGlass ? outerX + glassWallT : planCenterX - clearW / 2;
  const clearY = isGlass ? outerY + glassWallT : planCenterY - clearD / 2;
  const innerSpanW = isGlass ? outerW - glassWallT * 2 : clearW;
  const innerSpanD = isGlass ? outerD - glassWallT * 2 : clearD;

  const doorW = Math.min(cabW - 14, innerSpanW - 18, specs.doorWidth * planScale);

  // Sill cửa tầng & Sill cửa car nằm phía trước cabin
  const sillW = isGlass
    ? Math.min(innerSpanW - 14, Math.max(doorW + 64, innerSpanW * 0.88))
    : Math.max(doorW + 40, innerSpanW - 8);
  const sillX = planCenterX - sillW / 2;
  const sillLandingH = Math.min(14.5, Math.max(10.5, innerSpanD * 0.05));
  const sillCarH = sillLandingH;
  const sillLandingY = clearY + innerSpanD - sillLandingH - 0.5;
  const sillCarY = sillLandingY - sillCarH - 3;

  // Cabin (AA × BB): đối trọng sau đặt giữa; đối trọng trái/phải dồn cabin lệch về phía đối diện
  const cwtSideReserve = isSideCwt
    ? Math.min(innerSpanW - cabW - 18, Math.max(46, (innerSpanW - cabW) * 0.65))
    : (innerSpanW - cabW) / 2;
  const oppSideReserve = Math.max(16, innerSpanW - cabW - cwtSideReserve);
  const cabX = isSideCwt
    ? isLeftCwt
      ? clearX + cwtSideReserve
      : clearX + oppSideReserve
    : planCenterX - cabW / 2;
  const cabCenterX = cabX + cabW / 2;
  const cabY = sillCarY - cabD;
  const cabWallT = 4.2;
  const cabFrontWallT = isGlass ? 9.5 : 4.2;

  // Đối trọng phía sau Cabin (khi cwtPos === 'rear')
  const rearGap = Math.max(26, cabY - clearY);
  const cwtW = isGlass
    ? Math.min(Math.max(66, cabW * 0.64), innerSpanW - 88)
    : Math.min(Math.max(54, cabW * 0.72), innerSpanW - 68);
  const cwtD = Math.max(19, Math.min(28, rearGap * 0.44));
  const cwtX = planCenterX - cwtW / 2;
  const cwtY = clearY + Math.max(9, (rearGap - cwtD) * 0.46);
  const cwtEarW = isGlass ? 5.5 : 4;

  // Đối trọng bên hông Trái / Phải (khi isSideCwt)
  const sideCwtWallX = isLeftCwt ? clearX : clearX + innerSpanW;
  const sideCwtCabX = isLeftCwt ? cabX : cabX + cabW;
  const sideCwtGap = Math.max(36, Math.abs(sideCwtCabX - sideCwtWallX));
  const sideCwtThick = Math.max(15, Math.min(22, sideCwtGap * 0.35));
  const sideCwtLen = Math.min(Math.max(64, cabD * 0.54), innerSpanD - 78);
  const sideCwtLeftX = isLeftCwt ? clearX + 7 : sideCwtWallX - 7 - sideCwtThick;
  const sideCwtTopY = cabY + (cabD - sideCwtLen) / 2;
  const sideCwtCenterX = sideCwtLeftX + sideCwtThick / 2;
  const sideCwtCenterY = sideCwtTopY + sideCwtLen / 2;
  const sideCwtEarH = isGlass ? 5.5 : 4;

  const doorCenterX = cabCenterX;
  const doorX = doorCenterX - doorW / 2;
  const jambW = isGlass
    ? Math.min(17, Math.max(11, (innerSpanW - doorW) * 0.14))
    : Math.min(10.5, Math.max(8, (innerSpanW - doorW) * 0.1));
  const jambProtrude = isGlass ? 4.5 : 0;
  const jambH = isGlass
    ? outerY + outerD - (clearY + innerSpanD) + jambProtrude
    : Math.min(10.5, brickWallPx * 0.48);

  // Khoảng chừa tường gạch trước cho cửa tầng (thang xây chừa khe hở hai bên khung bao cửa)
  const brickPocketLeft = !isGlass ? Math.max(0, doorX - jambW - clearX) : 0;
  const brickPocketRight = !isGlass ? Math.max(0, clearX + clearW - (doorX + doorW + jambW)) : 0;
  const roughGapLeft = !isGlass ? Math.min(28, Math.max(12, brickPocketLeft * 0.55)) : 0;
  const roughGapRight = !isGlass ? Math.min(28, Math.max(12, brickPocketRight * 0.55)) : 0;
  const frontWallLeftW = !isGlass ? Math.max(0, brickPocketLeft - roughGapLeft) : 0;
  const frontWallRightW = !isGlass ? Math.max(0, brickPocketRight - roughGapRight) : 0;

  // Tọa độ ray cabin & các số chú thích (1) - (6)
  const cabRailCenterY = cabY + cabD * 0.5;
  const oppWallX = isSideCwt ? (isLeftCwt ? clearX + innerSpanW : clearX) : clearX;
  const oppCabSideX = isSideCwt ? (isLeftCwt ? cabX + cabW : cabX) : cabX;
  const oppSideGap = Math.max(12, Math.abs(oppCabSideX - oppWallX));
  const oppPlateW = Math.min(16, Math.max(7, oppSideGap - 15));

  const railCalloutSideLeft = cwtPos !== 'left'; // 'rear' và 'right' đặt (1),(3) bên trái; 'left' đặt bên phải
  const bhDimOffset = isSideCwt ? 54 : 24;

  const railTargetX = railCalloutSideLeft
    ? oppWallX + oppPlateW + 5
    : oppWallX - oppPlateW - 5;
  const plateTargetX = railCalloutSideLeft
    ? oppWallX + oppPlateW * 0.55
    : oppWallX - oppPlateW * 0.55;

  const callout1X = railCalloutSideLeft ? outerX - 28 : outerX + outerW + 26;
  const callout1Y = cabRailCenterY - 16;
  const callout3X = callout1X;
  const callout3Y = cabRailCenterY + 16;

  const cwtRailLeftX = cwtX - cwtEarW - 3.5;
  const cwtRailCenterY = cwtY + cwtD / 2;
  const sideTopCwtRailY = sideCwtTopY - sideCwtEarH - 4.3;

  const callout2X = !isSideCwt
    ? cwtRailLeftX
    : isLeftCwt
      ? outerX - 28
      : outerX + outerW + 26;
  const callout2Y = !isSideCwt
    ? isGlass
      ? outerY - 17
      : clearY - 7
    : sideTopCwtRailY - 10;

  const callout4X = !isSideCwt ? cwtX + Math.min(22, cwtW * 0.22) : sideCwtCenterX;
  const callout4Y = !isSideCwt ? cwtRailCenterY : sideCwtTopY + sideCwtLen * 0.24;

  const coDimY = !isGlass ? outerY + outerD + 12 : outerY + outerD + 22;
  const brickC5InGap = !isGlass && roughGapLeft >= 24;
  const brickC6InGap = !isGlass && roughGapRight >= 24;
  const callout5X = brickC5InGap
    ? doorX - jambW - roughGapLeft * 0.5
    : Math.max(outerX + 10, Math.min(doorX - 26, doorCenterX - 64));
  const callout5Y = brickC5InGap ? outerY + outerD - 4 : coDimY + 4;
  const callout6X = brickC6InGap
    ? doorX + doorW + jambW + roughGapRight * 0.5
    : Math.min(outerX + outerW - 10, Math.max(doorX + doorW + 26, doorCenterX + 64));
  const callout6Y = brickC6InGap ? outerY + outerD - 4 : coDimY + 4;

  const planLegendItems: [string, string][] = [
    ['1', 'Ray dẫn hướng Cabin (8K/T78)'],
    ['2', 'Ray dẫn hướng Đối trọng (8K/T50)'],
    ['3', 'Bas đỡ ray (Bracket liên kết)'],
    ['4', 'Khung Đối trọng (Puly / Cáp tải)'],
    ['5', 'Khung bao cửa tầng'],
    [
      '6',
      input.doorType === 'co'
        ? 'Sill & Cửa mở tim 2 cánh (CO)'
        : 'Sill & Cửa mở lùa 2 cánh (SO)',
    ],
  ];

  // --- 2. THÔNG SỐ CHIỀU CAO TẦNG / PIT / OH CHO PHỐI CẢNH 3D ---
  const floorCount = Math.max(1, specs.stops - 1);
  const normalizedFloors = Array.from({ length: floorCount }, (_, i) =>
    Math.max(2200, Math.min(6000, Number(input.floorHeights[i]) || 3300))
  );

  const totalMm = specs.totalHeight || specs.pitDepth + floorCount * 3300 + specs.ohHeight;
  const secScale = (1065 - 170) / totalMm;
  const rawTravel = normalizedFloors.reduce((a, b) => a + b, 0);

  // Tách OH thành: Tầng cuối (3300mm) + Phòng máy (1200–1300mm)
  const lastFloorMm = specs.ohHeight >= 4500 ? 3300 : Math.max(2400, specs.ohHeight - 1200);
  const machineRoomMm = Math.max(1000, specs.ohHeight - lastFloorMm);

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
    ['Vị trí đối trọng', specs.counterweightPositionLabel],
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
          <pattern id="brickHatchHorizontal" width="16" height="10" patternUnits="userSpaceOnUse">
            <rect width="16" height="10" fill="#ffffff" />
            <line x1="0" y1="5" x2="16" y2="5" stroke="#94a3b8" strokeWidth="0.7" />
            <line x1="0" y1="10" x2="16" y2="10" stroke="#94a3b8" strokeWidth="0.7" />
            <line x1="8" y1="0" x2="8" y2="5" stroke="#94a3b8" strokeWidth="0.7" />
            <line x1="0" y1="5" x2="0" y2="10" stroke="#94a3b8" strokeWidth="0.7" />
            <line x1="16" y1="5" x2="16" y2="10" stroke="#94a3b8" strokeWidth="0.7" />
          </pattern>
          <pattern id="brickHatchVertical" width="10" height="16" patternUnits="userSpaceOnUse">
            <rect width="10" height="16" fill="#ffffff" />
            <line x1="5" y1="0" x2="5" y2="16" stroke="#94a3b8" strokeWidth="0.7" />
            <line x1="10" y1="0" x2="10" y2="16" stroke="#94a3b8" strokeWidth="0.7" />
            <line x1="0" y1="8" x2="5" y2="8" stroke="#94a3b8" strokeWidth="0.7" />
            <line x1="5" y1="0" x2="10" y2="0" stroke="#94a3b8" strokeWidth="0.7" />
            <line x1="5" y1="16" x2="10" y2="16" stroke="#94a3b8" strokeWidth="0.7" />
          </pattern>
          <pattern id="concreteHatch" width="16" height="16" patternUnits="userSpaceOnUse">
            <rect width="16" height="16" fill="#f8fafc" />
            <polygon points="3,5 6,2 7,6" fill="none" stroke="#64748b" strokeWidth="0.7" />
            <polygon points="10,13 13,10 14,14" fill="none" stroke="#64748b" strokeWidth="0.7" />
            <circle cx="12" cy="4" r="0.7" fill="#64748b" />
            <circle cx="4" cy="12" r="0.7" fill="#64748b" />
            <circle cx="8" cy="8" r="0.6" fill="#94a3b8" />
          </pattern>
          <pattern id="isoBrickFront" width="12" height="7" patternTransform="skewY(10.93)" patternUnits="userSpaceOnUse">
            <rect width="12" height="7" fill="#ffffff" />
            <line x1="0" y1="3.5" x2="12" y2="3.5" stroke="#64748b" strokeWidth="0.6" />
            <line x1="0" y1="7" x2="12" y2="7" stroke="#64748b" strokeWidth="0.6" />
            <line x1="6" y1="0" x2="6" y2="3.5" stroke="#64748b" strokeWidth="0.6" />
            <line x1="0" y1="3.5" x2="0" y2="7" stroke="#64748b" strokeWidth="0.6" />
            <line x1="12" y1="3.5" x2="12" y2="7" stroke="#64748b" strokeWidth="0.6" />
          </pattern>
          <pattern id="isoBrickRight" width="11" height="7" patternTransform="skewY(-21.96)" patternUnits="userSpaceOnUse">
            <rect width="11" height="7" fill="#f8fafc" />
            <line x1="0" y1="3.5" x2="11" y2="3.5" stroke="#64748b" strokeWidth="0.6" />
            <line x1="0" y1="7" x2="11" y2="7" stroke="#64748b" strokeWidth="0.6" />
            <line x1="5.5" y1="0" x2="5.5" y2="3.5" stroke="#64748b" strokeWidth="0.6" />
            <line x1="0" y1="3.5" x2="0" y2="7" stroke="#64748b" strokeWidth="0.6" />
            <line x1="11" y1="3.5" x2="11" y2="7" stroke="#64748b" strokeWidth="0.6" />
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
        <text x={planCenterX} y="66" textAnchor="middle" fontSize="15.5" fontWeight="700" fill="#0f172a" letterSpacing="0.8">
          MẶT BẰNG BỐ TRÍ THANG MÁY
        </text>
        <line x1="145" y1="74" x2="415" y2="74" stroke="#cbd5e1" strokeWidth="1" />

        <text x="785" y="66" textAnchor="middle" fontSize="15.5" fontWeight="700" fill="#0f172a" letterSpacing="0.8">
          {input.elevatorType === 'thang_kinh'
            ? 'KẾT CẤU KHUNG THANG KÍNH (3D)'
            : 'KẾT CẤU HỐ THANG XÂY (3D)'}
        </text>
        <line x1="635" y1="74" x2="935" y2="74" stroke="#cbd5e1" strokeWidth="1" />

        {/* ================= 1. MẶT BẰNG BỐ TRÍ THANG MÁY ================= */}
        {/* Kết cấu vách hố: Khung thép + Kính (thang_kinh) hoặc Cột BTCT + Tường gạch (thang_xay) */}
        {isGlass ? (
          (() => {
            const ox = outerX;
            const oy = outerY;
            const ox2 = outerX + outerW;
            const oy2 = outerY + outerD;
            const colLeg = Math.min(25, Math.max(17, glassWallT * 2.65));
            const colFrontLegLeft = Math.min(colLeg, Math.max(10, doorX - jambW - ox - 3));
            const colFrontLegRight = Math.min(colLeg, Math.max(10, ox2 - (doorX + doorW + jambW) - 3));
            const lip = 2.5;

            return (
              <g>
                {/* Lòng hố trắng */}
                <rect x={ox} y={oy} width={outerW} height={outerD} fill="#ffffff" stroke="none" />

                {/* Khung bao ngoài hố thang kính (nét vừa cho đoạn kính để làm nổi bật 4 cột thép góc nét đậm) */}
                <polyline
                  points={`${doorX},${oy2} ${ox},${oy2} ${ox},${oy} ${ox2},${oy} ${ox2},${oy2} ${doorX + doorW},${oy2}`}
                  fill="none"
                  stroke="#0f172a"
                  strokeWidth="1.4"
                />

                {/* Các đường vách kính phía trong giữa 4 cột thép góc (trắng, không tô xanh) */}
                {ox2 - ox > colLeg * 2 + 6 && (
                  <line
                    x1={ox + colLeg - lip}
                    y1={clearY}
                    x2={ox2 - colLeg + lip}
                    y2={clearY}
                    stroke="#334155"
                    strokeWidth="0.95"
                  />
                )}
                {oy2 - oy > colLeg * 2 + 6 && (
                  <>
                    <line
                      x1={clearX}
                      y1={oy + colLeg - lip}
                      x2={clearX}
                      y2={oy2 - colLeg + lip}
                      stroke="#334155"
                      strokeWidth="0.95"
                    />
                    <line
                      x1={ox2 - glassWallT}
                      y1={oy + colLeg - lip}
                      x2={ox2 - glassWallT}
                      y2={oy2 - colLeg + lip}
                      stroke="#334155"
                      strokeWidth="0.95"
                    />
                  </>
                )}
                {/* Đường vách kính mặt trước hai bên cửa tầng */}
                {doorX > ox + colFrontLegLeft && (
                  <line
                    x1={ox + colFrontLegLeft - lip}
                    y1={clearY + innerSpanD}
                    x2={doorX}
                    y2={clearY + innerSpanD}
                    stroke="#334155"
                    strokeWidth="0.95"
                  />
                )}
                {ox2 - colFrontLegRight > doorX + doorW && (
                  <line
                    x1={doorX + doorW}
                    y1={clearY + innerSpanD}
                    x2={ox2 - colFrontLegRight + lip}
                    y2={clearY + innerSpanD}
                    stroke="#334155"
                    strokeWidth="0.95"
                  />
                )}

                {/* 4 cột thép góc chữ L nét đậm nổi bật đúng bản vẽ mẫu CAD */}
                {[
                  // Trên trái
                  {
                    lPts: `${ox},${oy + colLeg} ${ox},${oy} ${ox + colLeg},${oy}`,
                    cap1: [ox + colLeg, oy, ox + colLeg, clearY],
                    cap2: [ox, oy + colLeg, clearX, oy + colLeg],
                  },
                  // Trên phải
                  {
                    lPts: `${ox2 - colLeg},${oy} ${ox2},${oy} ${ox2},${oy + colLeg}`,
                    cap1: [ox2 - colLeg, oy, ox2 - colLeg, clearY],
                    cap2: [ox2, oy + colLeg, ox2 - glassWallT, oy + colLeg],
                  },
                  // Dưới trái
                  {
                    lPts: `${ox},${oy2 - colLeg} ${ox},${oy2} ${ox + colFrontLegLeft},${oy2}`,
                    cap1: [ox + colFrontLegLeft, oy2, ox + colFrontLegLeft, clearY + innerSpanD],
                    cap2: [ox, oy2 - colLeg, clearX, oy2 - colLeg],
                  },
                  // Dưới phải
                  {
                    lPts: `${ox2 - colFrontLegRight},${oy2} ${ox2},${oy2} ${ox2},${oy2 - colLeg}`,
                    cap1: [ox2 - colFrontLegRight, oy2, ox2 - colFrontLegRight, clearY + innerSpanD],
                    cap2: [ox2, oy2 - colLeg, ox2 - glassWallT, oy2 - colLeg],
                  },
                ].map(({ lPts, cap1, cap2 }, idx) => (
                  <g key={`steel-corner-${idx}`}>
                    <polyline
                      points={lPts}
                      fill="none"
                      stroke="#000000"
                      strokeWidth="3"
                      strokeLinecap="square"
                      strokeLinejoin="miter"
                    />
                    <line x1={cap1[0]} y1={cap1[1]} x2={cap1[2]} y2={cap1[3]} stroke="#000000" strokeWidth="2.1" />
                    <line x1={cap2[0]} y1={cap2[1]} x2={cap2[2]} y2={cap2[3]} stroke="#000000" strokeWidth="2.1" />
                  </g>
                ))}
              </g>
            );
          })()
        ) : (
          <g>
            {/* Nền lòng hố trắng */}
            <rect x={clearX} y={clearY} width={clearW} height={clearD} fill="#ffffff" stroke="none" />

            {/* Tường gạch trên */}
            <rect
              x={clearX}
              y={outerY}
              width={clearW}
              height={brickWallPx}
              fill="url(#brickHatchHorizontal)"
              stroke="#0f172a"
              strokeWidth="1.2"
            />
            {/* Tường gạch trái */}
            <rect
              x={outerX}
              y={clearY}
              width={brickWallPx}
              height={clearD}
              fill="url(#brickHatchVertical)"
              stroke="#0f172a"
              strokeWidth="1.2"
            />
            {/* Tường gạch phải */}
            <rect
              x={clearX + clearW}
              y={clearY}
              width={brickWallPx}
              height={clearD}
              fill="url(#brickHatchVertical)"
              stroke="#0f172a"
              strokeWidth="1.2"
            />
            {/* Tường gạch trước (trái & phải cửa tầng - chừa khoảng hở lắp khung bao cửa) */}
            {frontWallLeftW > 4 && (
              <rect
                x={clearX}
                y={clearY + clearD}
                width={frontWallLeftW}
                height={brickWallPx}
                fill="url(#brickHatchHorizontal)"
                stroke="#0f172a"
                strokeWidth="1.25"
              />
            )}
            {frontWallRightW > 4 && (
              <rect
                x={clearX + clearW - frontWallRightW}
                y={clearY + clearD}
                width={frontWallRightW}
                height={brickWallPx}
                fill="url(#brickHatchHorizontal)"
                stroke="#0f172a"
                strokeWidth="1.25"
              />
            )}

            {/* 4 Cột Bê tông cốt thép ở 4 góc */}
            {[
              [outerX, outerY],
              [clearX + clearW, outerY],
              [outerX, clearY + clearD],
              [clearX + clearW, clearY + clearD],
            ].map(([cx, cy], idx) => (
              <rect
                key={`col-${idx}`}
                x={cx}
                y={cy}
                width={brickWallPx}
                height={brickWallPx}
                fill="url(#concreteHatch)"
                stroke="#000000"
                strokeWidth="1.65"
              />
            ))}
          </g>
        )}

        {/* 2 Khung bao cửa tầng (5): chữ C ôm vách kính (thang_kinh) hoặc ô vuông nhỏ dưới Sill (thang_xay) */}
        {(() => {
          const jambTopY = clearY + innerSpanD;
          const leftOuterX = doorX - jambW;
          const rightInnerX = doorX + doorW;

          if (!isGlass) {
            return (
              <g>
                <rect
                  x={leftOuterX}
                  y={jambTopY}
                  width={jambW}
                  height={jambH}
                  fill="#ffffff"
                  stroke="#0f172a"
                  strokeWidth="1.4"
                />
                <rect
                  x={rightInnerX}
                  y={jambTopY}
                  width={jambW}
                  height={jambH}
                  fill="#ffffff"
                  stroke="#0f172a"
                  strokeWidth="1.4"
                />
              </g>
            );
          }

          const slotW = Math.min(2.6, jambW * 0.24);
          const slotTop = jambTopY + 1.4;
          const slotBottom = jambTopY + Math.max(4, jambH - jambProtrude - 1.2);
          return (
            <g>
              {/* Khung bao trái */}
              <rect
                x={leftOuterX}
                y={jambTopY}
                width={jambW}
                height={jambH}
                fill="none"
                stroke="#0f172a"
                strokeWidth="1.2"
              />
              <polyline
                points={`${doorX},${slotTop} ${doorX - slotW},${slotTop} ${doorX - slotW},${slotBottom} ${doorX},${slotBottom}`}
                fill="none"
                stroke="#334155"
                strokeWidth="0.85"
              />
              {/* Khung bao phải */}
              <rect
                x={rightInnerX}
                y={jambTopY}
                width={jambW}
                height={jambH}
                fill="none"
                stroke="#0f172a"
                strokeWidth="1.2"
              />
              <polyline
                points={`${rightInnerX},${slotTop} ${rightInnerX + slotW},${slotTop} ${rightInnerX + slotW},${slotBottom} ${rightInnerX},${slotBottom}`}
                fill="none"
                stroke="#334155"
                strokeWidth="0.85"
              />
            </g>
          );
        })()}

        {/* Đối trọng (4) & Bracket + Ray đối trọng (2) */}
        {!isSideCwt ? (
          <g>
            {/* Bracket đối trọng trái & phải bắt vào vách sau (vát chéo 45° + bản mã đỉnh) */}
            {[
              { side: 'left', edgeX: cwtX - cwtEarW },
              { side: 'right', edgeX: cwtX + cwtW + cwtEarW },
            ].map(({ side, edgeX }) => {
              const isLeft = side === 'left';
              const railClear = 5.5;
              const legInnerX = isLeft ? edgeX - railClear : edgeX + railClear;
              const legW = 9;
              const topW = 16.5;
              const brkTopY = clearY + 0.5;
              const brkBottomY = cwtY + cwtD + 3.5;
              const topDropY = Math.min(brkTopY + 11, cwtRailCenterY - 4);
              const chamferY = topDropY + 5.5;
              const dir = isLeft ? -1 : 1;

              const bracketPts = [
                `${legInnerX},${brkTopY}`,
                `${legInnerX + dir * topW},${brkTopY}`,
                `${legInnerX + dir * topW},${topDropY}`,
                `${legInnerX + dir * legW},${chamferY}`,
                `${legInnerX + dir * legW},${brkBottomY}`,
                `${legInnerX},${brkBottomY}`,
              ].join(' ');

              const boltX = legInnerX + dir * (legW / 2);
              const railBaseX = isLeft ? legInnerX : legInnerX - 2.4;
              const railStemX = isLeft ? legInnerX + 2.2 : edgeX + 1.2;
              const railStemW = Math.max(2.5, railClear - 3.4);

              return (
                <g key={`cwt-brk-${side}`}>
                  {/* Bản mã đỉnh dài tựa vách sau */}
                  <line
                    x1={isLeft ? legInnerX + dir * (topW + 6) : legInnerX - 7}
                    y1={brkTopY}
                    x2={isLeft ? legInnerX + 7 : legInnerX + dir * (topW + 6)}
                    y2={brkTopY}
                    stroke="#0f172a"
                    strokeWidth="1.2"
                  />
                  {/* Thân bracket vát chéo */}
                  <polygon points={bracketPts} fill="#ffffff" stroke="#334155" strokeWidth="0.95" />
                  {/* 2 lỗ bu-lông */}
                  <circle cx={boltX} cy={cwtRailCenterY - 5} r="1.3" fill="#ffffff" stroke="#334155" strokeWidth="0.85" />
                  <circle cx={boltX} cy={brkBottomY - 5} r="1.3" fill="#ffffff" stroke="#334155" strokeWidth="0.85" />
                  {/* Ray chữ T đối trọng (2) */}
                  <rect x={railBaseX} y={cwtRailCenterY - 5} width="2.4" height="10" fill="#0f172a" />
                  <rect x={railStemX} y={cwtRailCenterY - 1.5} width={railStemW} height="3" fill="#0f172a" />
                </g>
              );
            })}

            {/* Khung đối trọng có 2 tai dẫn hướng hai đầu */}
            {(() => {
              const earTopY = cwtRailCenterY - cwtD * 0.28;
              const earBotY = cwtRailCenterY + cwtD * 0.28;
              const cwtOuterPts = [
                `${cwtX},${cwtY}`,
                `${cwtX + cwtW},${cwtY}`,
                `${cwtX + cwtW},${earTopY}`,
                `${cwtX + cwtW + cwtEarW},${earTopY}`,
                `${cwtX + cwtW + cwtEarW},${earBotY}`,
                `${cwtX + cwtW},${earBotY}`,
                `${cwtX + cwtW},${cwtY + cwtD}`,
                `${cwtX},${cwtY + cwtD}`,
                `${cwtX},${earBotY}`,
                `${cwtX - cwtEarW},${earBotY}`,
                `${cwtX - cwtEarW},${earTopY}`,
                `${cwtX},${earTopY}`,
              ].join(' ');
              return (
                <>
                  <polygon points={cwtOuterPts} fill="#ffffff" stroke="#0f172a" strokeWidth="1.4" />
                  <rect
                    x={cwtX + 2.2}
                    y={cwtY + 2.2}
                    width={cwtW - 4.4}
                    height={cwtD - 4.4}
                    fill="none"
                    stroke="#64748b"
                    strokeWidth="0.75"
                  />
                </>
              );
            })()}

            {/* Chi tiết puly / móc cáp giữa đối trọng */}
            {cwtW >= 60 && (
              <g>
                <rect
                  x={planCenterX - 5}
                  y={cwtRailCenterY - 4.5}
                  width="17"
                  height="9"
                  fill="#ffffff"
                  stroke="#334155"
                  strokeWidth="0.85"
                />
                <circle cx={planCenterX - 2} cy={cwtRailCenterY - 4.5} r="1.4" fill="#ffffff" stroke="#334155" strokeWidth="0.8" />
                <circle cx={planCenterX - 2} cy={cwtRailCenterY + 4.5} r="1.4" fill="#ffffff" stroke="#334155" strokeWidth="0.8" />
                <circle cx={planCenterX - 8} cy={cwtRailCenterY} r="1.4" fill="#ffffff" stroke="#334155" strokeWidth="0.8" />
              </g>
            )}
          </g>
        ) : (
          <g>
            {/* Bracket đối trọng trên & dưới bắt vào vách hông (trái hoặc phải) */}
            {[
              { pos: 'top', edgeY: sideCwtTopY - sideCwtEarH },
              { pos: 'bottom', edgeY: sideCwtTopY + sideCwtLen + sideCwtEarH },
            ].map(({ pos, edgeY }) => {
              const isTop = pos === 'top';
              const railClear = 5.5;
              const legInnerY = isTop ? edgeY - railClear : edgeY + railClear;
              const legH = 9;
              const topH = 16;
              const brkWallX = isLeftCwt ? sideCwtWallX + 0.5 : sideCwtWallX - 0.5;
              const brkTipX = isLeftCwt ? sideCwtLeftX + sideCwtThick + 3.5 : sideCwtLeftX - 3.5;
              const dirX = isLeftCwt ? 1 : -1;
              const dirY = isTop ? -1 : 1;
              const wallDropX = isLeftCwt
                ? Math.min(brkWallX + 10.5, sideCwtCenterX - 4)
                : Math.max(brkWallX - 10.5, sideCwtCenterX + 4);
              const chamferX = wallDropX + dirX * 5;

              const bracketPts = [
                `${brkWallX},${legInnerY}`,
                `${brkWallX},${legInnerY + dirY * topH}`,
                `${wallDropX},${legInnerY + dirY * topH}`,
                `${chamferX},${legInnerY + dirY * legH}`,
                `${brkTipX},${legInnerY + dirY * legH}`,
                `${brkTipX},${legInnerY}`,
              ].join(' ');

              const boltY = legInnerY + dirY * (legH / 2);
              const railBaseY = isTop ? legInnerY : legInnerY - 2.4;
              const railStemY = isTop ? legInnerY + 2.2 : edgeY + 1.2;
              const railStemH = Math.max(2.5, railClear - 3.4);

              return (
                <g key={`side-cwt-brk-${pos}`}>
                  {/* Bản mã tựa vách hông */}
                  <line
                    x1={brkWallX}
                    y1={isTop ? legInnerY + dirY * (topH + 5) : legInnerY - 6}
                    x2={brkWallX}
                    y2={isTop ? legInnerY + 6 : legInnerY + dirY * (topH + 5)}
                    stroke="#0f172a"
                    strokeWidth="1.2"
                  />
                  {/* Thân bracket vát chéo */}
                  <polygon points={bracketPts} fill="#ffffff" stroke="#334155" strokeWidth="0.95" />
                  {/* 2 lỗ bu-lông */}
                  <circle cx={sideCwtCenterX - 4.5} cy={boltY} r="1.25" fill="#ffffff" stroke="#334155" strokeWidth="0.85" />
                  <circle cx={brkTipX - dirX * 4.5} cy={boltY} r="1.25" fill="#ffffff" stroke="#334155" strokeWidth="0.85" />
                  {/* Ray chữ T đối trọng (2) */}
                  <rect x={sideCwtCenterX - 5} y={railBaseY} width="10" height="2.4" fill="#0f172a" />
                  <rect x={sideCwtCenterX - 1.5} y={railStemY} width="3" height={railStemH} fill="#0f172a" />
                </g>
              );
            })}

            {/* Khung đối trọng dọc có 2 tai dẫn hướng trên & dưới */}
            {(() => {
              const earLeftX = sideCwtCenterX - sideCwtThick * 0.28;
              const earRightX = sideCwtCenterX + sideCwtThick * 0.28;
              const sideCwtOuterPts = [
                `${sideCwtLeftX},${sideCwtTopY}`,
                `${earLeftX},${sideCwtTopY}`,
                `${earLeftX},${sideCwtTopY - sideCwtEarH}`,
                `${earRightX},${sideCwtTopY - sideCwtEarH}`,
                `${earRightX},${sideCwtTopY}`,
                `${sideCwtLeftX + sideCwtThick},${sideCwtTopY}`,
                `${sideCwtLeftX + sideCwtThick},${sideCwtTopY + sideCwtLen}`,
                `${earRightX},${sideCwtTopY + sideCwtLen}`,
                `${earRightX},${sideCwtTopY + sideCwtLen + sideCwtEarH}`,
                `${earLeftX},${sideCwtTopY + sideCwtLen + sideCwtEarH}`,
                `${earLeftX},${sideCwtTopY + sideCwtLen}`,
                `${sideCwtLeftX},${sideCwtTopY + sideCwtLen}`,
              ].join(' ');
              return (
                <>
                  <polygon points={sideCwtOuterPts} fill="#ffffff" stroke="#0f172a" strokeWidth="1.4" />
                  <rect
                    x={sideCwtLeftX + 2.2}
                    y={sideCwtTopY + 2.2}
                    width={sideCwtThick - 4.4}
                    height={sideCwtLen - 4.4}
                    fill="none"
                    stroke="#64748b"
                    strokeWidth="0.75"
                  />
                </>
              );
            })()}

            {/* Chi tiết puly / móc cáp giữa đối trọng (xoay dọc) */}
            {sideCwtLen >= 58 && (
              <g>
                <rect
                  x={sideCwtCenterX - 4}
                  y={sideCwtCenterY - 4}
                  width="8"
                  height="15"
                  fill="#ffffff"
                  stroke="#334155"
                  strokeWidth="0.85"
                />
                <circle cx={sideCwtCenterX - 4} cy={sideCwtCenterY - 1} r="1.35" fill="#ffffff" stroke="#334155" strokeWidth="0.8" />
                <circle cx={sideCwtCenterX + 4} cy={sideCwtCenterY - 1} r="1.35" fill="#ffffff" stroke="#334155" strokeWidth="0.8" />
                <circle cx={sideCwtCenterX} cy={sideCwtCenterY - 7} r="1.35" fill="#ffffff" stroke="#334155" strokeWidth="0.8" />
              </g>
            )}
          </g>
        )}

        {/* Ray dẫn hướng Cabin (1) & Bas đỡ ray Bracket (3) (Trái & Phải) */}
        {[
          { side: 'left', wallX: clearX, cabSideX: cabX },
          { side: 'right', wallX: clearX + innerSpanW, cabSideX: cabX + cabW },
        ].map(({ side, wallX, cabSideX }) => {
          const isLeft = side === 'left';
          const isCwtSideRail = isSideCwt && ((isLeft && isLeftCwt) || (!isLeft && !isLeftCwt));
          const shoeX = isLeft ? cabSideX - 2.6 : cabSideX;

          if (isCwtSideRail) {
            // Bên có đối trọng hông: ray cabin đặt giữa mặt trong đối trọng và guốc trượt cabin, tay đỡ nối về vách
            const cwtInnerEdgeX = isLeft ? sideCwtLeftX + sideCwtThick : sideCwtLeftX;
            const anchorX = isLeft
              ? Math.max(cwtInnerEdgeX + 3, cabSideX - 18)
              : Math.min(cwtInnerEdgeX - 3, cabSideX + 18);
            const flangeW = 4;
            const flangeX = isLeft ? anchorX : anchorX - flangeW;
            const railFlangeX = isLeft ? flangeX + flangeW : flangeX - 2.4;
            const railTipX = isLeft ? cabSideX - 4 : cabSideX + 4;
            const railStemX = isLeft ? railFlangeX + 2.2 : railTipX;
            const railStemW = Math.max(3, Math.abs((isLeft ? railTipX : railFlangeX) - (isLeft ? railFlangeX + 2.2 : railTipX)));

            return (
              <g key={`cab-rail-${side}`}>
                {/* Tay giằng bracket đi qua sau đối trọng ra vách hố */}
                <line x1={wallX} y1={cabRailCenterY - 8} x2={anchorX} y2={cabRailCenterY - 8} stroke="#64748b" strokeWidth="0.85" strokeDasharray="3 2" />
                <line x1={wallX} y1={cabRailCenterY + 8} x2={anchorX} y2={cabRailCenterY + 8} stroke="#64748b" strokeWidth="0.85" strokeDasharray="3 2" />
                <rect x={flangeX} y={cabRailCenterY - 12} width={flangeW} height="24" fill="#ffffff" stroke="#334155" strokeWidth="0.9" />
                {/* Thanh giằng & guốc trượt cabin */}
                <rect x={shoeX} y={cabRailCenterY - 22} width="2.4" height="44" fill="#cbd5e1" stroke="#475569" strokeWidth="0.7" />
                <rect
                  x={isLeft ? shoeX - 4.5 : shoeX + 2.4}
                  y={cabRailCenterY - 10}
                  width="4.5"
                  height="2"
                  fill="#ffffff"
                  stroke="#475569"
                  strokeWidth="0.65"
                />
                <rect
                  x={isLeft ? shoeX - 4.5 : shoeX + 2.4}
                  y={cabRailCenterY + 8}
                  width="4.5"
                  height="2"
                  fill="#ffffff"
                  stroke="#475569"
                  strokeWidth="0.65"
                />
                {/* Ray chữ T cabin (1) */}
                <rect x={railFlangeX} y={cabRailCenterY - 6.5} width="2.4" height="13" fill="#0f172a" />
                <rect x={railStemX} y={cabRailCenterY - 1.6} width={railStemW} height="3.2" fill="#0f172a" />
              </g>
            );
          }

          const plateW = isSideCwt ? oppPlateW : Math.min(16, Math.max(7, Math.abs(cabSideX - wallX) - 16));
          const plateX = isLeft ? wallX : wallX - plateW;
          const railFlangeX = isLeft ? plateX + plateW : plateX - 2.6;
          const railTipX = isLeft ? cabSideX - 4 : cabSideX + 4;
          const railStemX = isLeft ? railFlangeX + 2.4 : railTipX;
          const railStemW = Math.max(3, Math.abs((isLeft ? railTipX : railFlangeX) - (isLeft ? railFlangeX + 2.4 : railTipX)));

          return (
            <g key={`cab-rail-${side}`}>
              {/* Bản mã bắt ray vào vách hố (3) */}
              <rect
                x={plateX}
                y={cabRailCenterY - 16}
                width={plateW}
                height="32"
                fill="#ffffff"
                stroke="#334155"
                strokeWidth="0.95"
              />
              <circle cx={plateX + plateW * 0.55} cy={cabRailCenterY - 9.5} r="1.35" fill="#ffffff" stroke="#334155" strokeWidth="0.8" />
              <circle cx={plateX + plateW * 0.55} cy={cabRailCenterY + 9.5} r="1.35" fill="#ffffff" stroke="#334155" strokeWidth="0.8" />
              {/* Thanh giằng & guốc trượt cabin kèm 2 tai gân */}
              <rect x={shoeX} y={cabRailCenterY - 22} width="2.4" height="44" fill="#cbd5e1" stroke="#475569" strokeWidth="0.7" />
              <rect
                x={isLeft ? shoeX - 4.5 : shoeX + 2.4}
                y={cabRailCenterY - 10}
                width="4.5"
                height="2"
                fill="#ffffff"
                stroke="#475569"
                strokeWidth="0.65"
              />
              <rect
                x={isLeft ? shoeX - 4.5 : shoeX + 2.4}
                y={cabRailCenterY + 8}
                width="4.5"
                height="2"
                fill="#ffffff"
                stroke="#475569"
                strokeWidth="0.65"
              />
              {/* Ray dẫn hướng chữ T (1) */}
              <rect x={railFlangeX} y={cabRailCenterY - 6.5} width="2.6" height="13" fill="#0f172a" />
              <rect x={railStemX} y={cabRailCenterY - 1.6} width={railStemW} height="3.2" fill="#0f172a" />
            </g>
          );
        })}

        {/* Cabin (Wcar × Dcar) với ngõ cửa mở phía trước */}
        {(() => {
          const innerLeft = cabX + cabWallT;
          const innerRight = cabX + cabW - cabWallT;
          const innerTop = cabY + cabWallT;
          const frontBottom = cabY + cabD;
          const innerFront = frontBottom - cabFrontWallT;
          const openLeft = Math.max(innerLeft + 4, doorX);
          const openRight = Math.min(innerRight - 4, doorX + doorW);
          const cabinPolygon = [
            `${cabX},${cabY}`,
            `${cabX + cabW},${cabY}`,
            `${cabX + cabW},${frontBottom}`,
            `${openRight},${frontBottom}`,
            `${openRight},${innerFront}`,
            `${innerRight},${innerFront}`,
            `${innerRight},${innerTop}`,
            `${innerLeft},${innerTop}`,
            `${innerLeft},${innerFront}`,
            `${openLeft},${innerFront}`,
            `${openLeft},${frontBottom}`,
            `${cabX},${frontBottom}`,
          ].join(' ');
          const wDimY = innerTop + (innerFront - innerTop) * 0.34;
          const dDimX = innerLeft + (innerRight - innerLeft) * 0.8;
          const dLabelY = innerTop + (innerFront - innerTop) * 0.56;

          return (
            <g>
              <polygon points={cabinPolygon} fill="#ffffff" stroke="#0f172a" strokeWidth="1.35" />
              {/* Tay vịn / gương vách sau cabin */}
              <line
                x1={innerLeft + 8}
                y1={innerTop + 2.4}
                x2={innerRight - 8}
                y2={innerTop + 2.4}
                stroke="#94a3b8"
                strokeWidth="2.4"
              />

              {/* Kích thước Wcar bên trong Cabin */}
              <line x1={innerLeft - 3} y1={wDimY} x2={innerRight + 3} y2={wDimY} stroke="#1e293b" strokeWidth="0.85" />
              <line x1={innerLeft - 2.5} y1={wDimY + 2.5} x2={innerLeft + 2.5} y2={wDimY - 2.5} stroke="#0f172a" strokeWidth="1.1" />
              <line x1={innerRight - 2.5} y1={wDimY + 2.5} x2={innerRight + 2.5} y2={wDimY - 2.5} stroke="#0f172a" strokeWidth="1.1" />
              <text x={cabCenterX} y={wDimY - 4} textAnchor="middle" fontSize="9.2" fontWeight="700" fill="#0f172a">
                Wcar {specs.cabinWidth}
              </text>

              {/* Kích thước Dcar bên trong Cabin */}
              <line x1={dDimX} y1={innerTop - 3} x2={dDimX} y2={innerFront + 3} stroke="#1e293b" strokeWidth="0.85" />
              <line x1={dDimX - 2.5} y1={innerTop + 2.5} x2={dDimX + 2.5} y2={innerTop - 2.5} stroke="#0f172a" strokeWidth="1.1" />
              <line x1={dDimX - 2.5} y1={innerFront + 2.5} x2={dDimX + 2.5} y2={innerFront - 2.5} stroke="#0f172a" strokeWidth="1.1" />
              <text
                x={dDimX - 5}
                y={dLabelY}
                textAnchor="middle"
                fontSize="9.2"
                fontWeight="700"
                fill="#0f172a"
                transform={`rotate(-90 ${dDimX - 5} ${dLabelY})`}
              >
                Dcar {specs.cabinDepth}
              </text>
            </g>
          );
        })()}

        {/* SILL CỬA CAR & SILL CỬA TẦNG */}
        {[
          { y: sillCarY, h: sillCarH, fullLabel: 'SILL CỬA CAR', shortLabel: 'SILL CAR' },
          { y: sillLandingY, h: sillLandingH, fullLabel: 'SILL CỬA TẦNG', shortLabel: 'SILL TẦNG' },
        ].map(({ y, h, fullLabel, shortLabel }) => {
          const leafY = y + h * 0.16;
          const leafH = Math.max(2.6, h * 0.24);
          const coLeafW = doorW / 2;
          const arrowY = y + h * 0.7;
          const leftArrowTip = Math.max(doorX + 4, doorCenterX - doorW * 0.38);
          const leftArrowTail = doorCenterX - doorW * 0.11;
          const rightArrowTail = doorCenterX + doorW * 0.11;
          const rightArrowTip = Math.min(doorX + doorW - 4, doorCenterX + doorW * 0.38);

          // Căn chữ nằm gọn trong khoang trái [sillX, doorX] với cỡ chữ lớn dễ đọc
          const leftPocketW = Math.max(0, doorX - sillX);
          const useShortLabel = leftPocketW < 46;
          const sillText = useShortLabel ? shortLabel : fullLabel;
          const charFactor = useShortLabel ? 4.8 : 7.5;
          const sillFontSize = Math.min(8.4, Math.max(5.2, (leftPocketW - 5) / charFactor));

          return (
            <g key={fullLabel}>
              <rect x={sillX} y={y} width={sillW} height={h} fill="#ffffff" stroke="#334155" strokeWidth="0.95" />
              {/* Kết cấu cánh cửa trên Sill */}
              {input.doorType === 'co' ? (
                <>
                  {/* 2 cánh mở tim gặp nhau tại trục giữa (CO), mép ngoài thẳng hàng khung bao cửa */}
                  <rect
                    x={doorX}
                    y={leafY}
                    width={coLeafW}
                    height={leafH}
                    fill="#f1f5f9"
                    stroke="#334155"
                    strokeWidth="0.85"
                  />
                  <rect
                    x={doorCenterX}
                    y={leafY}
                    width={coLeafW}
                    height={leafH}
                    fill="#f1f5f9"
                    stroke="#334155"
                    strokeWidth="0.85"
                  />
                  {/* Khe tiếp giáp 2 cánh tại tim cửa */}
                  <line x1={doorCenterX} y1={leafY} x2={doorCenterX} y2={leafY + leafH} stroke="#0f172a" strokeWidth="1.2" />
                  {/* Mũi tên mở tim 2 phía dưới mỗi cánh */}
                  <polygon
                    points={`${leftArrowTip},${arrowY} ${leftArrowTip + 4.5},${arrowY - 2.3} ${leftArrowTip + 4.5},${arrowY - 0.9} ${leftArrowTail},${arrowY - 0.9} ${leftArrowTail},${arrowY + 0.9} ${leftArrowTip + 4.5},${arrowY + 0.9} ${leftArrowTip + 4.5},${arrowY + 2.3}`}
                    fill="#cbd5e1"
                    stroke="#334155"
                    strokeWidth="0.65"
                  />
                  <polygon
                    points={`${rightArrowTip},${arrowY} ${rightArrowTip - 4.5},${arrowY - 2.3} ${rightArrowTip - 4.5},${arrowY - 0.9} ${rightArrowTail},${arrowY - 0.9} ${rightArrowTail},${arrowY + 0.9} ${rightArrowTip - 4.5},${arrowY + 0.9} ${rightArrowTip - 4.5},${arrowY + 2.3}`}
                    fill="#cbd5e1"
                    stroke="#334155"
                    strokeWidth="0.65"
                  />
                </>
              ) : (
                <>
                  {/* 2 cánh mở lùa (SO) xếp song song trên 2 rãnh */}
                  <rect x={doorX} y={y + h * 0.14} width={doorW * 0.65} height={Math.max(2.2, h * 0.18)} fill="#f1f5f9" stroke="#334155" strokeWidth="0.8" />
                  <rect x={doorX + doorW * 0.35} y={y + h * 0.36} width={doorW * 0.65} height={Math.max(2.2, h * 0.18)} fill="#e2e8f0" stroke="#334155" strokeWidth="0.8" />
                  <polygon
                    points={`${doorX + doorW - 7},${arrowY + 0.8} ${doorX + doorW - 11.5},${arrowY - 1.5} ${doorX + doorW - 11.5},${arrowY - 0.1} ${doorX + 10},${arrowY - 0.1} ${doorX + 10},${arrowY + 1.7} ${doorX + doorW - 11.5},${arrowY + 1.7} ${doorX + doorW - 11.5},${arrowY + 3.1}`}
                    fill="#cbd5e1"
                    stroke="#334155"
                    strokeWidth="0.65"
                  />
                </>
              )}
              {leftPocketW >= 24 && (
                <text
                  x={sillX + 3.5}
                  y={y + h / 2 + sillFontSize * 0.35}
                  fontSize={sillFontSize}
                  fontWeight="700"
                  fill="#0f172a"
                >
                  {sillText}
                </text>
              )}
            </g>
          );
        })}

        {/* Kích thước AH (Top) - Phủ bì với thang kính, Thông thủy với thang xây */}
        {(() => {
          const ahLeft = isGlass ? outerX : clearX;
          const ahRight = isGlass ? outerX + outerW : clearX + clearW;
          const ahDimY = outerY - 38;
          return (
            <g>
              <line x1={ahLeft} y1={ahDimY - 6} x2={ahLeft} y2={isGlass ? outerY - 4 : clearY - 4} stroke="#64748b" strokeWidth="0.8" />
              <line x1={ahRight} y1={ahDimY - 6} x2={ahRight} y2={isGlass ? outerY - 4 : clearY - 4} stroke="#64748b" strokeWidth="0.8" />
              <line
                x1={ahLeft + 2}
                y1={ahDimY}
                x2={ahRight - 2}
                y2={ahDimY}
                stroke="#1e293b"
                strokeWidth="1"
                markerStart="url(#arrowStart)"
                markerEnd="url(#arrowEnd)"
              />
              <text x={planCenterX} y={ahDimY - 6} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#0f172a">
                AH = {specs.outerWidth} mm{!isGlass ? ' (Thông thủy)' : ''}
              </text>
            </g>
          );
        })()}

        {/* Kích thước BH (Right) - tự động dời ra ngoài nếu có chú thích bên phải */}
        {(() => {
          const bhTop = isGlass ? outerY : clearY;
          const bhBottom = isGlass ? outerY + outerD : clearY + clearD;
          const bhDimX = outerX + outerW + bhDimOffset;
          return (
            <g>
              <line x1={isGlass ? outerX + outerW + 4 : clearX + clearW + 4} y1={bhTop} x2={bhDimX + 6} y2={bhTop} stroke="#64748b" strokeWidth="0.8" />
              <line x1={isGlass ? outerX + outerW + 4 : clearX + clearW + 4} y1={bhBottom} x2={bhDimX + 6} y2={bhBottom} stroke="#64748b" strokeWidth="0.8" />
              <line
                x1={bhDimX}
                y1={bhTop + 2}
                x2={bhDimX}
                y2={bhBottom - 2}
                stroke="#1e293b"
                strokeWidth="1"
                markerStart="url(#arrowStart)"
                markerEnd="url(#arrowEnd)"
              />
              <text
                x={bhDimX + 13}
                y={planCenterY}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="700"
                fill="#0f172a"
                transform={`rotate(-90 ${bhDimX + 13} ${planCenterY})`}
              >
                BH = {specs.outerDepth} mm{!isGlass ? ' (Thông thủy)' : ''}
              </text>
            </g>
          );
        })()}

        {/* Kích thước Cửa CO/SO & Hướng cửa vào thang máy (Bottom) */}
        <line x1={doorX} y1={clearY + innerSpanD + 4} x2={doorX} y2={coDimY + 6} stroke="#64748b" strokeWidth="0.85" />
        <line x1={doorX + doorW} y1={clearY + innerSpanD + 4} x2={doorX + doorW} y2={coDimY + 6} stroke="#64748b" strokeWidth="0.85" />
        <line x1={doorX - 3} y1={coDimY} x2={doorX + doorW + 3} y2={coDimY} stroke="#1e293b" strokeWidth="1" />
        <line x1={doorX - 3} y1={coDimY + 3} x2={doorX + 3} y2={coDimY - 3} stroke="#0f172a" strokeWidth="1.15" />
        <line x1={doorX + doorW - 3} y1={coDimY + 3} x2={doorX + doorW + 3} y2={coDimY - 3} stroke="#0f172a" strokeWidth="1.15" />
        <text x={doorCenterX} y={coDimY - 5} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#0f172a">
          {input.doorType.toUpperCase()}={specs.doorWidth}x{specs.doorHeight}
        </text>

        {/* Mũi tên kép hướng cửa vào thang máy */}
        <polyline
          points={`${doorCenterX - 10},${coDimY + 19} ${doorCenterX},${coDimY + 13} ${doorCenterX + 10},${coDimY + 19}`}
          fill="none"
          stroke="#334155"
          strokeWidth="1.2"
        />
        <polyline
          points={`${doorCenterX - 10},${coDimY + 23.5} ${doorCenterX},${coDimY + 17.5} ${doorCenterX + 10},${coDimY + 23.5}`}
          fill="none"
          stroke="#334155"
          strokeWidth="1.2"
        />
        <text x={doorCenterX} y={coDimY + 36} textAnchor="middle" fontSize="9.6" fontWeight="600" fill="#334155">
          Hướng cửa vào thang máy
        </text>

        {/* Các vòng tròn đánh số chú thích (1) - (6) */}
        <g>
          {/* (1) Ray dẫn hướng Cabin */}
          <line x1={callout1X} y1={callout1Y} x2={railTargetX} y2={cabRailCenterY - 1} stroke="#64748b" strokeWidth="1" />
          <circle cx={callout1X} cy={callout1Y} r="8.5" fill="#ffffff" stroke="#0f172a" strokeWidth="1" />
          <text x={callout1X} y={callout1Y + 3.2} textAnchor="middle" fontSize="8.8" fontWeight="700" fill="#0f172a">1</text>

          {/* (2) Ray dẫn hướng Đối trọng */}
          <line
            x1={callout2X}
            y1={callout2Y}
            x2={!isSideCwt ? cwtRailLeftX : sideCwtCenterX}
            y2={!isSideCwt ? cwtRailCenterY : sideTopCwtRailY}
            stroke="#64748b"
            strokeWidth="1"
          />
          <circle cx={callout2X} cy={callout2Y} r="8.5" fill="#ffffff" stroke="#0f172a" strokeWidth="1" />
          <text x={callout2X} y={callout2Y + 3.2} textAnchor="middle" fontSize="8.8" fontWeight="700" fill="#0f172a">2</text>

          {/* (3) Bas đỡ ray (Bracket) */}
          <line x1={callout3X} y1={callout3Y} x2={plateTargetX} y2={cabRailCenterY + 9.5} stroke="#64748b" strokeWidth="1" />
          <circle cx={callout3X} cy={callout3Y} r="8.5" fill="#ffffff" stroke="#0f172a" strokeWidth="1" />
          <text x={callout3X} y={callout3Y + 3.2} textAnchor="middle" fontSize="8.8" fontWeight="700" fill="#0f172a">3</text>

          {/* (4) Đối trọng */}
          <circle cx={callout4X} cy={callout4Y} r="7.5" fill="#ffffff" stroke="#0f172a" strokeWidth="1" />
          <text x={callout4X} y={callout4Y + 3} textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#0f172a">4</text>

          {/* (5) Khung bao cửa tầng */}
          <line x1={callout5X} y1={callout5Y} x2={doorX - jambW * 0.5} y2={clearY + innerSpanD + jambH * 0.65} stroke="#64748b" strokeWidth="1" />
          <circle cx={callout5X} cy={callout5Y} r="8.5" fill="#ffffff" stroke="#0f172a" strokeWidth="1" />
          <text x={callout5X} y={callout5Y + 3.2} textAnchor="middle" fontSize="8.8" fontWeight="700" fill="#0f172a">5</text>

          {/* (6) Sill & Cửa tầng */}
          <line
            x1={callout6X}
            y1={callout6Y}
            x2={Math.min(sillX + sillW - 8, doorX + doorW + 18)}
            y2={sillLandingY + sillLandingH / 2}
            stroke="#64748b"
            strokeWidth="1"
          />
          <circle cx={callout6X} cy={callout6Y} r="8.5" fill="#ffffff" stroke="#0f172a" strokeWidth="1" />
          <text x={callout6X} y={callout6Y + 3.2} textAnchor="middle" fontSize="8.8" fontWeight="700" fill="#0f172a">6</text>
        </g>

        {/* Bảng chú thích linh kiện (1) - (6) */}
        <g transform="translate(56, 536)">
          <text x="0" y="0" fontSize="9.5" fontWeight="700" fill="#0f172a" letterSpacing="0.3">
            CHÚ THÍCH THIẾT BỊ MẶT BẰNG:
          </text>
          {planLegendItems.map(([num, text], idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const lx = col * 242;
            const ly = 15 + row * 17;
            return (
              <g key={`legend-${num}`} transform={`translate(${lx}, ${ly})`}>
                <circle cx="6.5" cy="-3" r="6.5" fill="#f8fafc" stroke="#334155" strokeWidth="0.9" />
                <text x="6.5" y="0" textAnchor="middle" fontSize="7.8" fontWeight="700" fill="#0f172a">
                  {num}
                </text>
                <text x="17" y="0" fontSize="9" fontWeight="500" fill="#334155">
                  {text}
                </text>
              </g>
            );
          })}
        </g>

        {/* Ghi chú Mặt bằng */}
        <g transform="translate(56, 604)">
          <text x="0" y="0" fontSize="9.4" fontWeight="700" fill="#334155">
            GHI CHÚ KẾT CẤU:
          </text>
          <text x="0" y="15" fontSize="9" fill="#475569">
            • {specs.structureSpec}
          </text>
          <text x="0" y="30" fontSize="9" fill="#475569">
            • Sai lệch chiều rộng từ trục đối xứng: +40 / -20 mm · Độ thẳng đứng: ≤ 10 mm
          </text>
        </g>

        {/* ================= 2. BẢNG ĐẶC TÍNH KỸ THUẬT CHUNG ================= */}
        <g transform="translate(56, 658)">
          <text x="235" y="0" textAnchor="middle" fontSize="14.5" fontWeight="700" fill="#0f172a" letterSpacing="0.5">
            BẢNG ĐẶC TÍNH KỸ THUẬT CHUNG
          </text>
          <rect x="0" y="12" width="470" height={specRows.length * 29} fill="#ffffff" stroke="#0f172a" strokeWidth="1.2" />
          <line x1="180" y1="12" x2="180" y2={12 + specRows.length * 29} stroke="#94a3b8" strokeWidth="1" />
          {specRows.map(([label, val], idx) => {
            const rowY = 12 + idx * 29;
            return (
              <g key={label}>
                {idx > 0 && <line x1="0" y1={rowY} x2="470" y2={rowY} stroke="#cbd5e1" strokeWidth="0.8" />}
                <rect x="1" y={rowY + 1} width="178" height="27" fill={idx % 2 === 0 ? '#f8fafc' : '#ffffff'} />
                <text x="10" y={rowY + 18} fontSize="10.6" fontWeight="600" fill="#334155">
                  {label}
                </text>
                <text x="190" y={rowY + 18} fontSize="10.6" fontWeight="700" fill="#0f172a">
                  {val}
                </text>
              </g>
            );
          })}
        </g>

        {/* ================= 3. PHỐI CẢNH 3D HỐ THANG (THANG KÍNH & THANG XÂY) ================= */}
        {(() => {
          // Góc nhìn trục đo 3D (Isometric) chuẩn CAD:
          // Mặt trước (cửa) nghiêng xuống-phải (u), mặt hông phải nghiêng lên-phải (v)
          const flX = 696;
          const ux = 88;
          const uy = 17; // góc ~10.9°
          const vx = 62;
          const vy = -25; // góc ~-22°
          const frontAngleDeg = (Math.atan2(uy, ux) * 180) / Math.PI;
          const depthRatio = vy / vx;
          const frontSlope = uy / ux;

          const isoTopY = 148;
          const isoBotY = 1044;
          const availH = isoBotY - isoTopY;

          // Chiều cao hố PIT & các khoang tầng (Tầng 1..stops + Khoang tầng cuối -> TUM + Phòng máy)
          const pitPx = Math.max(64, Math.min(82, specs.pitDepth * secScale * 1.35));
          const shaftAvailH = availH - pitPx;

          type IsoBay = {
            id: string;
            floorLabel: string;
            heightMm: number;
            yBot: number;
            yTop: number;
            hPx: number;
            isMachineRoom?: boolean;
          };

          const totalShaftMm = rawTravel + lastFloorMm + machineRoomMm;
          const rawBayH = [
            ...normalizedFloors.map((h) => Math.max(46, (h / totalShaftMm) * shaftAvailH)),
            Math.max(46, (lastFloorMm / totalShaftMm) * shaftAvailH),
            Math.max(44, (machineRoomMm / totalShaftMm) * shaftAvailH),
          ];
          const rawSum = rawBayH.reduce((a, b) => a + b, 0);
          const bayScale = shaftAvailH / rawSum;

          const bays: IsoBay[] = [];
          let curY = isoBotY - pitPx;
          for (let i = 0; i < normalizedFloors.length; i++) {
            const hPx = rawBayH[i] * bayScale;
            const yTop = curY - hPx;
            bays.push({
              id: `bay-${i + 1}`,
              floorLabel: `TẦNG ${i + 1}`,
              heightMm: normalizedFloors[i],
              yBot: curY,
              yTop,
              hPx,
            });
            curY = yTop;
          }
          // Khoang tầng trên cùng (từ TẦNG stops lên TUM / Mái tầng trên cùng)
          const topBayH = rawBayH[normalizedFloors.length] * bayScale;
          bays.push({
            id: `bay-${specs.stops}`,
            floorLabel: `TẦNG ${specs.stops}`,
            heightMm: lastFloorMm,
            yBot: curY,
            yTop: curY - topBayH,
            hPx: topBayH,
          });
          curY -= topBayH;

          // Khoang phòng máy (từ TUM lên nóc khung / Tầng tum)
          const mrBayH = rawBayH[normalizedFloors.length + 1] * bayScale;
          bays.push({
            id: 'bay-tum',
            floorLabel: isGlass ? 'TUM' : 'MÁI',
            heightMm: machineRoomMm,
            yBot: curY,
            yTop: curY - mrBayH,
            hPx: mrBayH,
            isMachineRoom: true,
          });

          const ptFL = (y: number): [number, number] => [flX, y];
          const ptFR = (y: number): [number, number] => [flX + ux, y + uy];
          const ptBL = (y: number): [number, number] => [flX + vx, y + vy];
          const ptBR = (y: number): [number, number] => [flX + ux + vx, y + uy + vy];
          const ptsStr = (pts: [number, number][]) => pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

          // Độ dày cột & dầm (thang xây cột BTCT hơi dày hơn thanh thép V120 một chút)
          const colF = isGlass ? 6.2 : 7.4;
          const colFuY = colF * frontSlope;
          const colR = isGlass ? 5.4 : 6.4;
          const colRvY = colR * depthRatio;
          const beamH = isGlass ? 5.8 : 6.4;

          const renderCornerColumn = (
            x: number,
            yTop: number,
            yBot: number,
            kind: 'FL' | 'FR' | 'BL' | 'BR',
            key: string
          ) => {
            if (kind === 'FR') {
              return (
                <g key={key}>
                  <polygon
                    points={ptsStr([
                      [x - colF, yTop - colFuY],
                      [x, yTop],
                      [x, yBot],
                      [x - colF, yBot - colFuY],
                    ])}
                    fill="#ffffff"
                    stroke="#0f172a"
                    strokeWidth="0.95"
                  />
                  <polygon
                    points={ptsStr([
                      [x, yTop],
                      [x + colR, yTop + colRvY],
                      [x + colR, yBot + colRvY],
                      [x, yBot],
                    ])}
                    fill="#f8fafc"
                    stroke="#0f172a"
                    strokeWidth="0.95"
                  />
                </g>
              );
            }
            if (kind === 'FL') {
              return (
                <g key={key}>
                  <polygon
                    points={ptsStr([
                      [x, yTop],
                      [x + colF, yTop + colFuY],
                      [x + colF, yBot + colFuY],
                      [x, yBot],
                    ])}
                    fill="#ffffff"
                    stroke="#0f172a"
                    strokeWidth="0.95"
                  />
                  <polygon
                    points={ptsStr([
                      [x + colF, yTop + colFuY],
                      [x + colF + colR * 0.7, yTop + colFuY + colRvY * 0.7],
                      [x + colF + colR * 0.7, yBot + colFuY + colRvY * 0.7],
                      [x + colF, yBot + colFuY],
                    ])}
                    fill="#f1f5f9"
                    stroke="#334155"
                    strokeWidth="0.75"
                  />
                </g>
              );
            }
            if (kind === 'BR') {
              return (
                <g key={key}>
                  <polygon
                    points={ptsStr([
                      [x - colR, yTop - colRvY],
                      [x, yTop],
                      [x, yBot],
                      [x - colR, yBot - colRvY],
                    ])}
                    fill="#f8fafc"
                    stroke="#0f172a"
                    strokeWidth="0.95"
                  />
                  <polygon
                    points={ptsStr([
                      [x - colR - colF * 0.7, yTop - colRvY - colFuY * 0.7],
                      [x - colR, yTop - colRvY],
                      [x - colR, yBot - colRvY],
                      [x - colR - colF * 0.7, yBot - colRvY - colFuY * 0.7],
                    ])}
                    fill="#f1f5f9"
                    stroke="#334155"
                    strokeWidth="0.75"
                  />
                </g>
              );
            }
            return (
              <g key={key}>
                <polygon
                  points={ptsStr([
                    [x, yTop],
                    [x + colF * 0.75, yTop + colFuY * 0.75],
                    [x + colF * 0.75, yBot + colFuY * 0.75],
                    [x, yBot],
                  ])}
                  fill="#f8fafc"
                  stroke="#334155"
                  strokeWidth="0.85"
                />
                <polygon
                  points={ptsStr([
                    [x - colR * 0.65, yTop - colRvY * 0.65],
                    [x, yTop],
                    [x, yBot],
                    [x - colR * 0.65, yBot - colRvY * 0.65],
                  ])}
                  fill="#f1f5f9"
                  stroke="#334155"
                  strokeWidth="0.8"
                />
              </g>
            );
          };

          const renderBeam = (
            p1: [number, number],
            p2: [number, number],
            key: string,
            fill = '#ffffff',
            showTopEdge = false
          ) => {
            const [x1, y1] = p1;
            const [x2, y2] = p2;
            return (
              <g key={key}>
                {showTopEdge && (
                  <polygon
                    points={ptsStr([
                      [x1, y1],
                      [x2, y2],
                      [x2 + colR * 0.75, y2 + colRvY * 0.75],
                      [x1 + colR * 0.75, y1 + colRvY * 0.75],
                    ])}
                    fill="#f8fafc"
                    stroke="#334155"
                    strokeWidth="0.75"
                  />
                )}
                <polygon
                  points={ptsStr([
                    [x1, y1],
                    [x2, y2],
                    [x2, y2 + beamH],
                    [x1, y1 + beamH],
                  ])}
                  fill={fill}
                  stroke="#0f172a"
                  strokeWidth="0.9"
                />
              </g>
            );
          };

          const renderLandingSlab = (y: number, label: string, key: string) => {
            const outRatio = 0.62;
            const dxOut = -vx * outRatio;
            const dyOut = -vy * outRatio;
            const fl = ptFL(y);
            const fr = ptFR(y);
            const flOut: [number, number] = [fl[0] + dxOut, fl[1] + dyOut];
            const frOut: [number, number] = [fr[0] + dxOut, fr[1] + dyOut];
            const slabT = 4.5;
            const cx = (fl[0] + fr[0] + flOut[0] + frOut[0]) / 4;
            const cy = (fl[1] + fr[1] + flOut[1] + frOut[1]) / 4 + 3;

            return (
              <g key={key}>
                <polygon
                  points={ptsStr([flOut, frOut, fr, fl])}
                  fill="#ffffff"
                  stroke="#0f172a"
                  strokeWidth="1.05"
                />
                <polygon
                  points={ptsStr([
                    flOut,
                    frOut,
                    [frOut[0], frOut[1] + slabT],
                    [flOut[0], flOut[1] + slabT],
                  ])}
                  fill="#f8fafc"
                  stroke="#0f172a"
                  strokeWidth="0.95"
                />
                <polygon
                  points={ptsStr([
                    frOut,
                    fr,
                    [fr[0], fr[1] + slabT],
                    [frOut[0], frOut[1] + slabT],
                  ])}
                  fill="#e2e8f0"
                  stroke="#0f172a"
                  strokeWidth="0.95"
                />
                {isGlass && (
                  <text
                    x={cx}
                    y={cy}
                    textAnchor="middle"
                    fontSize="8.8"
                    fontWeight="700"
                    fill="#0f172a"
                    transform={`rotate(${frontAngleDeg.toFixed(2)} ${cx} ${cy})`}
                  >
                    {label}
                  </text>
                )}
              </g>
            );
          };

          // Chú thích cao độ kiến trúc bên trái cho Thang xây (Tầng tum, Mái tầng trên cùng, Sàn tầng...)
          const renderDatumCallout = (targetX: number, targetY: number, label: string, key: string) => {
            const dotX = 562;
            const lineY = targetY;
            return (
              <g key={key}>
                <line x1={dotX} y1={lineY} x2={targetX} y2={lineY} stroke="#0f172a" strokeWidth="0.85" />
                <circle cx={dotX} cy={lineY} r="4.8" fill="#ffffff" stroke="#0f172a" strokeWidth="0.9" />
                <path d={`M ${dotX} ${lineY} L ${dotX} ${lineY - 4.8} A 4.8 4.8 0 0 1 ${dotX + 4.8} ${lineY} Z`} fill="#0f172a" />
                <path d={`M ${dotX} ${lineY} L ${dotX} ${lineY + 4.8} A 4.8 4.8 0 0 1 ${dotX - 4.8} ${lineY} Z`} fill="#0f172a" />
                <text x={dotX + 9} y={lineY - 3.5} fontSize="8.3" fontWeight="700" fill="#0f172a">
                  {label}
                </text>
              </g>
            );
          };

          // Hố PIT 3D bên dưới Tầng 1
          const pitTopY = isoBotY - pitPx;
          const pitBotY = isoBotY;
          const flPT = ptFL(pitTopY);
          const frPT = ptFR(pitTopY);
          const brPT = ptBR(pitTopY);
          const blPT = ptBL(pitTopY);
          const flPB = ptFL(pitBotY);
          const frPB = ptFR(pitBotY);
          const brPB = ptBR(pitBotY);

          const pitFrontCX = (flPT[0] + frPT[0] + flPB[0] + frPB[0]) / 4;
          const pitSlabDrop = -vy * 0.62 + 4.5;
          const pitFrontCY = (flPT[1] + frPT[1]) / 2 + pitSlabDrop + (pitPx - pitSlabDrop) * 0.56 + 3;

          const extDx1 = 34;
          const extDx2 = 72;
          const extDx3 = 110;
          const brDimPt = (y: number, dx: number): [number, number] => {
            const [bx, by] = ptBR(y);
            return [bx + dx, by + dx * frontSlope];
          };

          const topRoofY = bays[bays.length - 1].yTop;
          const tumFloorY = bays[bays.length - 1].yBot;
          const topStopFloorY = bays[bays.length - 2].yBot;

          return (
            <g>
              {/* 1. HỐ PIT 3D */}
              <g>
                <polygon
                  points={ptsStr([flPT, blPT, brPT, frPT])}
                  fill="#f8fafc"
                  stroke="#334155"
                  strokeWidth="0.9"
                />
                <line
                  x1={blPT[0]}
                  y1={blPT[1]}
                  x2={blPT[0]}
                  y2={blPT[1] + pitPx * 0.55}
                  stroke="#334155"
                  strokeWidth="0.9"
                />
                <polygon
                  points={ptsStr([flPT, frPT, frPB, flPB])}
                  fill="#ffffff"
                  stroke="#0f172a"
                  strokeWidth="1.2"
                />
                <polygon
                  points={ptsStr([frPT, brPT, brPB, frPB])}
                  fill={isGlass ? '#f8fafc' : 'url(#isoBrickRight)'}
                  stroke="#0f172a"
                  strokeWidth="1.2"
                />
                {/* Nếu là thang xây: viền cột BTCT hai bên mặt hông hố PIT */}
                {!isGlass && (
                  <>
                    <polygon
                      points={ptsStr([
                        frPT,
                        [frPT[0] + colR, frPT[1] + colRvY],
                        [frPB[0] + colR, frPB[1] + colRvY],
                        frPB,
                      ])}
                      fill="#f8fafc"
                      stroke="#0f172a"
                      strokeWidth="0.95"
                    />
                    <polygon
                      points={ptsStr([
                        [brPT[0] - colR, brPT[1] - colRvY],
                        brPT,
                        brPB,
                        [brPB[0] - colR, brPB[1] - colRvY],
                      ])}
                      fill="#f8fafc"
                      stroke="#0f172a"
                      strokeWidth="0.95"
                    />
                  </>
                )}
                <text
                  x={pitFrontCX}
                  y={pitFrontCY}
                  textAnchor="middle"
                  fontSize="9.8"
                  fontWeight="700"
                  fill="#0f172a"
                  transform={`rotate(${frontAngleDeg.toFixed(2)} ${pitFrontCX} ${pitFrontCY})`}
                >
                  Hố PIT
                </text>

                {/* Kích thước PIT bên phải dưới H1 */}
                {(() => {
                  const pTopR = brDimPt(pitTopY, extDx1);
                  const pBotR = brDimPt(pitBotY, extDx1);
                  const tx = pTopR[0] + 10;
                  const ty = (pTopR[1] + pBotR[1]) / 2;
                  return (
                    <g>
                      <line x1={brPB[0]} y1={brPB[1]} x2={pBotR[0] + 5} y2={pBotR[1]} stroke="#94a3b8" strokeWidth="0.65" />
                      <line x1={pTopR[0]} y1={pTopR[1]} x2={pBotR[0]} y2={pBotR[1]} stroke="#0f172a" strokeWidth="0.85" markerStart="url(#arrowStart)" markerEnd="url(#arrowEnd)" />
                      <text x={tx} y={ty} textAnchor="middle" fontSize="8.3" fontWeight="700" fill="#0f172a" transform={`rotate(-90 ${tx} ${ty})`}>
                        PIT {specs.pitDepth}
                      </text>
                    </g>
                  );
                })()}

                {/* Kích thước bề rộng AH ở đáy Hố PIT */}
                {(() => {
                  const dyDim = 18;
                  const x1 = flPB[0];
                  const y1 = flPB[1] + dyDim;
                  const x2 = frPB[0];
                  const y2 = frPB[1] + dyDim;
                  const mx = (x1 + x2) / 2;
                  const my = (y1 + y2) / 2 + 11;
                  return (
                    <g>
                      <line x1={flPB[0]} y1={flPB[1] + 2} x2={x1} y2={y1 + 4} stroke="#64748b" strokeWidth="0.7" />
                      <line x1={frPB[0]} y1={frPB[1] + 2} x2={x2} y2={y2 + 4} stroke="#64748b" strokeWidth="0.7" />
                      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#0f172a" strokeWidth="0.85" />
                      <line x1={x1 - 2.5} y1={y1 + 2.5} x2={x1 + 2.5} y2={y1 - 2.5} stroke="#0f172a" strokeWidth="1" />
                      <line x1={x2 - 2.5} y1={y2 + 2.5} x2={x2 + 2.5} y2={y2 - 2.5} stroke="#0f172a" strokeWidth="1" />
                      <text
                        x={mx}
                        y={my}
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight="700"
                        fill="#0f172a"
                        transform={`rotate(${frontAngleDeg.toFixed(2)} ${mx} ${my})`}
                      >
                        {specs.outerWidth}
                      </text>
                    </g>
                  );
                })()}
              </g>

              {/* 2. TỪNG KHOANG TẦNG TỪ DƯỚI LÊN TRÊN */}
              {bays.map((bay, idx) => {
                const flT = ptFL(bay.yTop);
                const frT = ptFR(bay.yTop);
                const blT = ptBL(bay.yTop);
                const brT = ptBR(bay.yTop);
                const flB = ptFL(bay.yBot);
                const frB = ptFR(bay.yBot);
                const blB = ptBL(bay.yBot);
                const brB = ptBR(bay.yBot);

                const yMid = (bay.yBot + bay.yTop) / 2;
                const lintelRatio = Math.min(0.74, 2300 / bay.heightMm);
                const yLintel = bay.yBot - bay.hPx * lintelRatio;

                const flM = ptFL(yMid);
                const frM = ptFR(yMid);
                const blM = ptBL(yMid);
                const brM = ptBR(yMid);
                const flL = ptFL(yLintel);
                const frL = ptFR(yLintel);

                const showDetailedLabels = bay.hPx >= 46;

                return (
                  <g key={bay.id}>
                    {/* A. Nếu là thang xây: vẽ tường gạch mặt trong phía sau & trái để thấy chiều sâu hố xây qua cửa */}
                    {!isGlass && (
                      <>
                        <polygon
                          points={ptsStr([blT, brT, brB, blB])}
                          fill="url(#isoBrickFront)"
                          stroke="#475569"
                          strokeWidth="0.7"
                        />
                        <polygon
                          points={ptsStr([flT, blT, blB, flB])}
                          fill="url(#isoBrickRight)"
                          stroke="#475569"
                          strokeWidth="0.7"
                        />
                      </>
                    )}

                    {/* B. Cột sau trái BL */}
                    {renderCornerColumn(blT[0], blT[1], blB[1], 'BL', `${bay.id}-col-bl`)}

                    {/* C. Hệ dầm ngang phía sau & trái */}
                    {renderBeam(blT, brT, `${bay.id}-top-back`, '#f8fafc', true)}
                    {renderBeam(flT, blT, `${bay.id}-top-left`, '#f8fafc', true)}
                    {!bay.isMachineRoom && (
                      <>
                        {renderBeam(blM, brM, `${bay.id}-mid-back`, '#f8fafc', true)}
                        {renderBeam(flM, blM, `${bay.id}-mid-left`, '#f8fafc', true)}
                      </>
                    )}
                    {idx === 0 && (
                      <>
                        {renderBeam(blB, brB, `${bay.id}-bot-back`, '#f8fafc', true)}
                        {renderBeam(flB, blB, `${bay.id}-bot-left`, '#f8fafc', true)}
                      </>
                    )}

                    {/* D. Nếu là thang xây: sàn phòng máy (TUM) kèm lỗ kỹ thuật kéo cáp */}
                    {!isGlass && bay.isMachineRoom && (
                      <g>
                        <polygon
                          points={ptsStr([flB, frB, brB, blB])}
                          fill="#f8fafc"
                          stroke="#0f172a"
                          strokeWidth="0.95"
                        />
                        {/* Lỗ kỹ thuật ở giữa sàn phòng máy */}
                        {(() => {
                          const holePts: [number, number][] = [
                            [flB[0] + ux * 0.34 + vx * 0.34, flB[1] + uy * 0.34 + vy * 0.34],
                            [flB[0] + ux * 0.68 + vx * 0.34, flB[1] + uy * 0.68 + vy * 0.34],
                            [flB[0] + ux * 0.68 + vx * 0.66, flB[1] + uy * 0.68 + vy * 0.66],
                            [flB[0] + ux * 0.34 + vx * 0.66, flB[1] + uy * 0.34 + vy * 0.66],
                          ];
                          return (
                            <polygon
                              points={ptsStr(holePts)}
                              fill="#ffffff"
                              stroke="#0f172a"
                              strokeWidth="0.9"
                            />
                          );
                        })()}
                      </g>
                    )}

                    {/* E. Tường gạch mặt hông phải (thang xây) trước khi vẽ cột/dầm phải */}
                    {!isGlass && (
                      <polygon
                        points={ptsStr([frT, brT, brB, frB])}
                        fill="url(#isoBrickRight)"
                        stroke="#0f172a"
                        strokeWidth="0.9"
                      />
                    )}

                    {/* F. Cột sau phải BR & dầm ngang mặt hông phải */}
                    {renderCornerColumn(brT[0], brT[1], brB[1], 'BR', `${bay.id}-col-br`)}
                    {renderBeam(frT, brT, `${bay.id}-top-right`, '#f8fafc', true)}
                    {!bay.isMachineRoom && renderBeam(frM, brM, `${bay.id}-mid-right`, '#f8fafc', true)}
                    {idx === 0 && renderBeam(frB, brB, `${bay.id}-bot-right`, '#f8fafc', true)}

                    {/* G. Nếu là thang xây: mảng tường gạch mặt trước phía trên lanh tô cửa / quanh ô cửa sổ phòng máy */}
                    {!isGlass && !bay.isMachineRoom && (
                      <polygon
                        points={ptsStr([flT, frT, frL, flL])}
                        fill="url(#isoBrickFront)"
                        stroke="#0f172a"
                        strokeWidth="0.9"
                      />
                    )}
                    {!isGlass && bay.isMachineRoom && (
                      (() => {
                        // Mặt trước phòng máy: tường gạch bao quanh ô thoáng chữ nhật (giống ảnh mẫu, gọn sạch)
                        const winL = 0.16;
                        const winR = 0.84;
                        const winTopRatio = 0.24;
                        const winBotRatio = 0.78;
                        const yWinTop = (ratio: number) => bay.yTop + (bay.yBot - bay.yTop) * ratio;
                        const wt = yWinTop(winTopRatio);
                        const wb = yWinTop(winBotRatio);
                        const p1: [number, number] = [flT[0] + ux * winL, wt + uy * winL];
                        const p2: [number, number] = [flT[0] + ux * winR, wt + uy * winR];
                        const p3: [number, number] = [flT[0] + ux * winR, wb + uy * winR];
                        const p4: [number, number] = [flT[0] + ux * winL, wb + uy * winL];
                        const apronTopL: [number, number] = [flT[0], wb];
                        const apronTopR: [number, number] = [frT[0], wb + uy];
                        const lintelBotL: [number, number] = [flT[0], wt];
                        const lintelBotR: [number, number] = [frT[0], wt + uy];
                        return (
                          <g>
                            {/* Phần gạch phía dưới ô thoáng */}
                            <polygon points={ptsStr([apronTopL, apronTopR, frB, flB])} fill="url(#isoBrickFront)" stroke="#0f172a" strokeWidth="0.85" />
                            {/* Phần gạch phía trên ô thoáng */}
                            <polygon points={ptsStr([flT, frT, lintelBotR, lintelBotL])} fill="url(#isoBrickFront)" stroke="#0f172a" strokeWidth="0.85" />
                            {/* Trụ gạch trái & phải ô thoáng */}
                            <polygon points={ptsStr([lintelBotL, p1, p4, apronTopL])} fill="url(#isoBrickFront)" stroke="#0f172a" strokeWidth="0.85" />
                            <polygon points={ptsStr([p2, lintelBotR, apronTopR, p3])} fill="url(#isoBrickFront)" stroke="#0f172a" strokeWidth="0.85" />
                            {/* Viền ô thoáng phòng máy */}
                            <polygon points={ptsStr([p1, p2, p3, p4])} fill="none" stroke="#0f172a" strokeWidth="1" />
                          </g>
                        );
                      })()
                    )}

                    {/* H. Cột trước trái FL, dầm mặt trước & Cột trước phải FR */}
                    {renderCornerColumn(flT[0], flT[1], flB[1], 'FL', `${bay.id}-col-fl`)}
                    {renderBeam(flT, frT, `${bay.id}-top-front`, '#ffffff', false)}
                    {!bay.isMachineRoom && renderBeam(flL, frL, `${bay.id}-lintel-front`, '#ffffff', false)}
                    {idx === 0 && renderBeam(flB, frB, `${bay.id}-bot-front`, '#ffffff', false)}
                    {renderCornerColumn(frT[0], frT[1], frB[1], 'FR', `${bay.id}-col-fr`)}

                    {/* I. Sàn tầng nhô ra tại đáy khoang */}
                    {renderLandingSlab(bay.yBot, bay.floorLabel, `${bay.id}-slab`)}

                    {/* J. Chú thích bên trái: 2300mm (Thang kính) hoặc cao độ kiến trúc (Thang xây) + Hướng cửa tại Tầng 1 */}
                    {!bay.isMachineRoom && isGlass && showDetailedLabels && (
                      (() => {
                        const outD = -54;
                        const dxOut = outD;
                        const dyOut = outD * depthRatio;
                        const pB: [number, number] = [flB[0] + dxOut, flB[1] + dyOut];
                        const pL: [number, number] = [flL[0] + dxOut, flL[1] + dyOut];
                        const lx = pB[0] - 6;
                        const ly = (pB[1] + pL[1]) / 2;
                        return (
                          <g>
                            <line x1={flL[0]} y1={flL[1]} x2={pL[0] - 4} y2={pL[1]} stroke="#64748b" strokeWidth="0.65" />
                            <line x1={flB[0]} y1={flB[1]} x2={pB[0] - 4} y2={pB[1]} stroke="#64748b" strokeWidth="0.65" />
                            <line x1={pL[0]} y1={pL[1]} x2={pB[0]} y2={pB[1]} stroke="#334155" strokeWidth="0.8" markerStart="url(#arrowStart)" markerEnd="url(#arrowEnd)" />
                            <text
                              x={lx}
                              y={ly}
                              textAnchor="middle"
                              fontSize="8"
                              fontWeight="600"
                              fill="#334155"
                              transform={`rotate(-90 ${lx} ${ly})`}
                            >
                              2300
                            </text>
                          </g>
                        );
                      })()
                    )}

                    {/* Mũi tên Hướng cửa tại Tầng 1 (chung cả thang kính & thang xây) */}
                    {idx === 0 && (
                      <g>
                        <line
                          x1={flB[0] - 32}
                          y1={flB[1] - 16}
                          x2={flB[0] + 10}
                          y2={flB[1] - 32}
                          stroke="#0f172a"
                          strokeWidth="0.95"
                          markerEnd="url(#arrowEnd)"
                        />
                        <text
                          x={flB[0] - 18}
                          y={flB[1] - 30}
                          textAnchor="middle"
                          fontSize="7.6"
                          fontWeight="700"
                          fill="#0f172a"
                          transform={`rotate(-21 ${flB[0] - 18} ${flB[1] - 30})`}
                        >
                          Hướng cửa
                        </text>
                      </g>
                    )}

                    {/* Chú thích cao độ kiến trúc bên trái cho Thang xây (gọn sạch, không rườm rà) */}
                    {!isGlass && (
                      bay.isMachineRoom
                        ? renderDatumCallout(flB[0] - 38, flB[1] + 14, 'Mái tầng trên cùng', 'datum-mai')
                        : specs.stops <= 6 || idx === 0 || idx === bays.length - 2
                          ? renderDatumCallout(flB[0] - 38, flB[1] + 14, `Sàn tầng ${idx + 1}`, `datum-s${idx + 1}`)
                          : idx === 1
                            ? renderDatumCallout(flB[0] - 38, flB[1] + 14, `Sàn tầng 2..${specs.stops - 1}`, 'datum-s-mid')
                            : null
                    )}

                    {/* K. Kích thước bên phải: Cột 1 (H_i/2 hoặc machineRoomMm) & Cột 2 (H_i) */}
                    {(() => {
                      const brTopPt = ptBR(bay.yTop);
                      const brBotPt = ptBR(bay.yBot);
                      const brMidPt = ptBR(yMid);
                      const d1Top = brDimPt(bay.yTop, extDx1);
                      const d1Bot = brDimPt(bay.yBot, extDx1);
                      const d1Mid = brDimPt(yMid, extDx1);
                      const d2Top = brDimPt(bay.yTop, extDx2);
                      const d2Bot = brDimPt(bay.yBot, extDx2);

                      const floorIdxLabel = idx + 1;
                      const hCol2Label = `H${floorIdxLabel}=${bay.heightMm}`;

                      return (
                        <g>
                          <line x1={brTopPt[0]} y1={brTopPt[1]} x2={d2Top[0] + 5} y2={d2Top[1]} stroke="#94a3b8" strokeWidth="0.65" />
                          {idx === 0 && (
                            <line x1={brBotPt[0]} y1={brBotPt[1]} x2={d2Bot[0] + 5} y2={d2Bot[1]} stroke="#94a3b8" strokeWidth="0.65" />
                          )}
                          {isGlass && !bay.isMachineRoom && (
                            <line x1={brMidPt[0]} y1={brMidPt[1]} x2={d1Mid[0] + 4} y2={d1Mid[1]} stroke="#94a3b8" strokeWidth="0.65" />
                          )}

                          {bay.isMachineRoom ? (
                            <>
                              <line x1={d1Top[0]} y1={d1Top[1]} x2={d1Bot[0]} y2={d1Bot[1]} stroke="#1e293b" strokeWidth="0.85" markerStart="url(#arrowStart)" markerEnd="url(#arrowEnd)" />
                              <text
                                x={d1Top[0] + 10}
                                y={(d1Top[1] + d1Bot[1]) / 2}
                                textAnchor="middle"
                                fontSize="8.5"
                                fontWeight="700"
                                fill="#285c9a"
                                transform={`rotate(-90 ${d1Top[0] + 10} ${(d1Top[1] + d1Bot[1]) / 2})`}
                              >
                                {bay.heightMm}
                              </text>
                            </>
                          ) : (
                            <>
                              {isGlass && (
                                <>
                                  <line x1={d1Top[0]} y1={d1Top[1]} x2={d1Mid[0]} y2={d1Mid[1]} stroke="#475569" strokeWidth="0.8" markerStart="url(#arrowStart)" markerEnd="url(#arrowEnd)" />
                                  <line x1={d1Mid[0]} y1={d1Mid[1]} x2={d1Bot[0]} y2={d1Bot[1]} stroke="#475569" strokeWidth="0.8" markerStart="url(#arrowStart)" markerEnd="url(#arrowEnd)" />
                                  {showDetailedLabels && (
                                    <>
                                      <text
                                        x={d1Top[0] + 9}
                                        y={(d1Top[1] + d1Mid[1]) / 2}
                                        textAnchor="middle"
                                        fontSize="7.4"
                                        fontWeight="600"
                                        fill="#475569"
                                        transform={`rotate(-90 ${d1Top[0] + 9} ${(d1Top[1] + d1Mid[1]) / 2})`}
                                      >
                                        H{floorIdxLabel}/2
                                      </text>
                                      <text
                                        x={d1Mid[0] + 9}
                                        y={(d1Mid[1] + d1Bot[1]) / 2}
                                        textAnchor="middle"
                                        fontSize="7.4"
                                        fontWeight="600"
                                        fill="#475569"
                                        transform={`rotate(-90 ${d1Mid[0] + 9} ${(d1Mid[1] + d1Bot[1]) / 2})`}
                                      >
                                        H{floorIdxLabel}/2
                                      </text>
                                    </>
                                  )}
                                </>
                              )}
                              <line x1={d2Top[0]} y1={d2Top[1]} x2={d2Bot[0]} y2={d2Bot[1]} stroke="#0f172a" strokeWidth="0.9" markerStart="url(#arrowStart)" markerEnd="url(#arrowEnd)" />
                              <text
                                x={d2Top[0] + 10}
                                y={(d2Top[1] + d2Bot[1]) / 2}
                                textAnchor="middle"
                                fontSize="8.3"
                                fontWeight="700"
                                fill="#0f172a"
                                transform={`rotate(-90 ${d2Top[0] + 10} ${(d2Top[1] + d2Bot[1]) / 2})`}
                              >
                                {hCol2Label}
                              </text>
                            </>
                          )}
                        </g>
                      );
                    })()}
                  </g>
                );
              })}

              {/* 3. NÓC PHÒNG MÁY (Tầng tum) + Móc treo palan (cho thang xây) */}
              {(() => {
                const flRoof = ptFL(topRoofY);
                const frRoof = ptFR(topRoofY);
                const brRoof = ptBR(topRoofY);
                const blRoof = ptBL(topRoofY);
                const hookX = (flRoof[0] + brRoof[0]) / 2;
                const hookY = (flRoof[1] + brRoof[1]) / 2;
                return (
                  <g>
                    <polygon
                      points={ptsStr([flRoof, frRoof, brRoof, blRoof])}
                      fill="#ffffff"
                      stroke="#0f172a"
                      strokeWidth="1.15"
                    />
                    {!isGlass && (
                      <>
                        {renderDatumCallout(flRoof[0], flRoof[1], 'Tầng tum', 'datum-tum')}
                        {/* Móc treo palan trên nóc phòng máy */}
                        <circle cx={hookX} cy={hookY} r="2.2" fill="#ffffff" stroke="#0f172a" strokeWidth="0.9" />
                        <polyline
                          points={`${hookX},${hookY - 2} ${hookX},${hookY - 22} ${hookX + 46},${hookY - 22}`}
                          fill="none"
                          stroke="#334155"
                          strokeWidth="0.85"
                        />
                        <text x={hookX + 50} y={hookY - 19} fontSize="8.3" fontWeight="700" fill="#0f172a">
                          Móc treo palan
                        </text>
                        {/* Nhãn Phòng máy gọn bên cạnh cửa sổ tum */}
                        <text x={flX - 10} y={(topRoofY + tumFloorY) / 2 + 3} textAnchor="end" fontSize="8.2" fontWeight="600" fill="#334155">
                          Phòng máy
                        </text>
                      </>
                    )}
                  </g>
                );
              })()}

              {/* 4. KÍCH THƯỚC TỔNG OH = {specs.ohHeight} Ở CỘT NGOÀI CÙNG BÊN PHẢI */}
              {(() => {
                const brOhTop = ptBR(topRoofY);
                const brOhBot = ptBR(topStopFloorY);
                const d3Top = brDimPt(topRoofY, extDx3);
                const d3Bot = brDimPt(topStopFloorY, extDx3);
                const tx = d3Top[0] + 11;
                const ty = (d3Top[1] + d3Bot[1]) / 2;
                return (
                  <g>
                    <line x1={brOhTop[0]} y1={brOhTop[1]} x2={d3Top[0] + 5} y2={d3Top[1]} stroke="#64748b" strokeWidth="0.7" />
                    <line x1={brOhBot[0]} y1={brOhBot[1]} x2={d3Bot[0] + 5} y2={d3Bot[1]} stroke="#64748b" strokeWidth="0.7" />
                    <line x1={d3Top[0]} y1={d3Top[1]} x2={d3Bot[0]} y2={d3Bot[1]} stroke="#285c9a" strokeWidth="1" markerStart="url(#arrowStart)" markerEnd="url(#arrowEnd)" />
                    <text
                      x={tx}
                      y={ty}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="700"
                      fill="#285c9a"
                      transform={`rotate(-90 ${tx} ${ty})`}
                    >
                      OH = {specs.ohHeight}
                    </text>
                  </g>
                );
              })()}
            </g>
          );
        })()}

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
