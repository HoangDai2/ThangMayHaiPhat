export type DrawingElevatorType = 'thang_kinh' | 'thang_xay';
export type DrawingDoorType = 'co' | 'so';
export type DrawingCounterweightPosition = 'rear' | 'left' | 'right';

export interface ElevatorDrawingInput {
  elevatorType: DrawingElevatorType;
  doorType: DrawingDoorType;
  counterweightPosition?: DrawingCounterweightPosition;
  shaftWidth: number; // AH: Rộng phủ bì khung (thang kính) hoặc rộng thông thủy hố (thang xây) (mm)
  shaftDepth: number; // BH: Sâu phủ bì khung (thang kính) hoặc sâu thông thủy hố (thang xây) (mm)
  pitDepth: number; // PIT (mm)
  stops: number; // Số điểm dừng (2..12)
  floorHeights: number[]; // Chiều cao tầng 1..(stops-1) (mm)
  ohHeight: number; // OH (mm)
}

export interface ElevatorDrawingSpecs {
  lineName: string;
  brandCode: string;
  modelCode: string;
  loadKg: number;
  persons: number;
  speed: string;
  controlSystem: string;
  tractionMachine: string;
  powerSupply: string;
  lightingSupply: string;
  stops: number;
  outerWidth: number; // AH (phủ bì)
  outerDepth: number; // BH (phủ bì)
  clearWidth: number; // AH lọt lòng
  clearDepth: number; // BH lọt lòng
  cabinWidth: number; // AA
  cabinDepth: number; // BB
  cabinHeight: number; // H2300
  doorWidth: number; // CO / SO W
  doorHeight: number; // H2100
  doorTypeLabel: string;
  counterweightPosition: DrawingCounterweightPosition;
  counterweightPositionLabel: string;
  elevatorTypeLabel: string;
  structureSpec: string;
  pitDepth: number;
  ohHeight: number;
  travelHeight: number;
  totalHeight: number;
  warnings: string[];
}

export const DEFAULT_DRAWING_INPUT: ElevatorDrawingInput = {
  elevatorType: 'thang_kinh',
  doorType: 'co',
  counterweightPosition: 'rear',
  shaftWidth: 1600,
  shaftDepth: 1600,
  pitDepth: 800,
  stops: 4,
  floorHeights: [3300, 3300, 3300],
  ohHeight: 4500,
};

const roundTo50 = (value: number) => Math.round(value / 50) * 50;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function calculateElevatorSpecs(input: ElevatorDrawingInput): ElevatorDrawingSpecs {
  const safeOuterWidth = clamp(Number(input.shaftWidth) || 1500, 1000, 3500);
  const safeOuterDepth = clamp(Number(input.shaftDepth) || 1500, 1000, 3500);
  const safePit = clamp(Number(input.pitDepth) || 800, 250, 2200);
  const safeStops = clamp(Math.round(Number(input.stops) || 4), 2, 12);
  const safeOh = clamp(Number(input.ohHeight) || 4400, 2600, 6000);

  // Thang kính dùng cột thép định hình V120 / hộp 120 => lọt lòng trừ ~240mm phủ bì (hoặc 100mm cho khung hộp 50)
  // Theo BV CHUẨN Hải Phát: khung thép V120 / C120*40, trừ phủ bì 120mm mỗi chiều
  const frameDeduction = input.elevatorType === 'thang_kinh' ? 120 : 0;
  const clearWidth = Math.max(950, safeOuterWidth - frameDeduction);
  const clearDepth = Math.max(950, safeOuterDepth - frameDeduction);

  // Cabin (AA x BB):
  // - Đối trọng sau: rộng trừ 400mm, sâu trừ 600mm
  // - Đối trọng ngang (trái/phải): rộng trừ 650mm, sâu trừ 350mm
  const counterweightPosition: DrawingCounterweightPosition = input.counterweightPosition ?? 'rear';
  const isSideCwt = counterweightPosition === 'left' || counterweightPosition === 'right';
  const cabinWidth = Math.max(550, roundTo50(clearWidth - (isSideCwt ? 650 : 400)));
  const cabinDepth = Math.max(600, roundTo50(clearDepth - (isSideCwt ? 350 : 600)));
  const cabinHeight = 2300;

  // Cửa tầng (CO / SO):
  // BV CHUẨN: AH 1300 -> CO 600-650; AH 1600 -> CO 750
  const doorRatio = input.doorType === 'co' ? 0.47 : 0.56;
  const minDoorWidth = cabinWidth >= 700 ? 600 : Math.max(450, cabinWidth - 100);
  const maxDoorWidth = Math.max(minDoorWidth, cabinWidth - 100);
  const doorWidth = clamp(roundTo50(Math.min(clearWidth * doorRatio, maxDoorWidth)), minDoorWidth, 1100);
  const doorHeight = 2100;

  const counterweightPositionLabel =
    counterweightPosition === 'left'
      ? 'Đối trọng bên trái'
      : counterweightPosition === 'right'
        ? 'Đối trọng bên phải'
        : 'Đối trọng sau';

  // Tải trọng & tốc độ theo tiêu chuẩn EHP (Hải Phát Elevator)
  const cabinArea = (cabinWidth * cabinDepth) / 1_000_000;
  let loadKg = 350;
  let persons = 4;
  if (cabinArea <= 0.72) {
    loadKg = 300;
    persons = 4;
  } else if (cabinArea <= 1.05) {
    loadKg = 350;
    persons = 5;
  } else if (cabinArea <= 1.32) {
    loadKg = 450;
    persons = 6;
  } else if (cabinArea <= 1.65) {
    loadKg = 630;
    persons = 8;
  } else if (cabinArea <= 1.98) {
    loadKg = 750;
    persons = 10;
  } else {
    loadKg = 1000;
    persons = 13;
  }

  const speed = loadKg >= 450 ? '60 m/ph (1.0 m/s)' : '30 m/ph (0.5 m/s)';
  const lineName = safePit < 500 || safeOh < 3600 ? 'Tiết kiệm không gian' : 'Tiêu chuẩn EHP';
  const typeCode = input.elevatorType === 'thang_kinh' ? 'K' : 'X';
  const doorCode = input.doorType === 'co' ? 'CO' : 'SO';
  const modelCode = `EHP-${loadKg}-${typeCode}-${doorCode}`;

  const floorCount = safeStops - 1;
  const normalizedFloors = Array.from({ length: floorCount }, (_, idx) =>
    clamp(Number(input.floorHeights[idx]) || 3300, 2200, 6000)
  );
  const travelHeight = normalizedFloors.reduce((sum, h) => sum + h, 0);
  const totalHeight = safePit + travelHeight + safeOh;

  const warnings: string[] = [];
  if (clearWidth < 1250 || clearDepth < 1250) {
    warnings.push('Kích thước lọt lòng hố nhỏ (< 1250mm), kỹ sư Hải Phát cần khảo sát thực tế để bố trí ray 8K tối ưu.');
  }
  if (safePit < 500) {
    warnings.push('Hố Pit nông (< 500mm) cần áp dụng giải pháp chống thấm & giảm chấn Pit nông chuyên biệt.');
  }
  if (safeOh < 3800) {
    warnings.push('Chiều cao OH thấp (< 3800mm), khuyến nghị dùng máy kéo không hộp số Fuji để đảm bảo khoảng an toàn đỉnh giếng.');
  }

  return {
    lineName,
    brandCode: 'EHP (Hải Phát Elevator)',
    modelCode,
    loadKg,
    persons,
    speed,
    controlSystem: 'Simplex Vi xử lý - VVVF (Độc lập)',
    tractionMachine: 'Fuji - Made in Korea',
    powerSupply: 'Động lực AC 380V 50Hz 3 Phase 30A',
    lightingSupply: 'Chiếu sáng AC 220V 50Hz 1 Phase 05A',
    stops: safeStops,
    outerWidth: safeOuterWidth,
    outerDepth: safeOuterDepth,
    clearWidth,
    clearDepth,
    cabinWidth,
    cabinDepth,
    cabinHeight,
    doorWidth,
    doorHeight,
    doorTypeLabel: input.doorType === 'co' ? `CO W${doorWidth}×H2100 (Mở tim)` : `SO W${doorWidth}×H2100 (Mở lùa)`,
    counterweightPosition,
    counterweightPositionLabel,
    elevatorTypeLabel:
      input.elevatorType === 'thang_kinh' ? 'Thang kính khung thép V120' : 'Thang xây hố cột bê tông',
    structureSpec:
      input.elevatorType === 'thang_kinh'
        ? 'Thép V120×4, giằng C120×40, bản mã 200×200×10, kính 8.38mm'
        : 'Đà giữ rail 100×200 giữa tầng, lanh tô bê tông cửa tầng',
    pitDepth: safePit,
    ohHeight: safeOh,
    travelHeight,
    totalHeight,
    warnings,
  };
}
