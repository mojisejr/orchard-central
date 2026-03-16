export type ActivityKind = "watering" | "spraying";

export type ActivityTone = "ok" | "warn" | "alert" | "unknown";

export type ActivityInsight = {
  kind: ActivityKind;
  lastAt: Date | null;
  dateLabel: string;
  daysSince: number | null;
  daysSinceLabel: string;
  activityDateSummary: string;
  tone: ActivityTone;
  icon: "✅" | "⚠️" | "🚨" | "•";
  hint: string;
};

export type WeatherInsightDay = {
  date: Date;
  dateLabel: string;
  condition: string;
  tempMaxC: number | null;
  tempMinC: number | null;
  rainMm: number | null;
  windKph: number | null;
  solarRadiationWm2: number | null;
  humidityPct: number | null;
  vpdKpa: number | null;
  evaporationBand: "slow" | "medium" | "fast" | "very-fast";
  deltaMmRun: number | null;
  volatility3Run: number | null;
  flipFlag: boolean;
  trend3Run: "up" | "down" | "flat" | "insufficient";
  rainConfidencePct: number;
  confidenceBand: "high" | "medium" | "low" | "insufficient";
  confidenceRationale: string;
};

const DAY_MS = 24 * 60 * 60 * 1000;

export function formatDateDmy(date: Date | null) {
  if (!date) {
    return "ไม่มีข้อมูล";
  }

  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();

  return `${dd}/${mm}/${yyyy}`;
}

export function getElapsedDays(from: Date | null, to = new Date()) {
  if (!from) {
    return null;
  }

  if (!(from instanceof Date) || Number.isNaN(from.getTime())) {
    return null;
  }

  if (!(to instanceof Date) || Number.isNaN(to.getTime())) {
    return null;
  }

  const fromDay = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const toDay = new Date(to.getFullYear(), to.getMonth(), to.getDate());

  return Math.max(0, Math.floor((toDay.getTime() - fromDay.getTime()) / DAY_MS));
}

export function formatElapsedDays(days: number | null) {
  if (days === null) {
    return "ไม่พบประวัติ";
  }

  if (days === 0) {
    return "วันนี้";
  }

  if (days === 1) {
    return "1 วันที่แล้ว";
  }

  return `${days} วันที่แล้ว`;
}

export function formatActivityDateSummary(lastAt: Date | null, now = new Date()) {
  const dateLabel = formatDateDmy(lastAt);
  const daysSinceLabel = formatElapsedDays(getElapsedDays(lastAt, now));

  return {
    dateLabel,
    daysSinceLabel,
    activityDateSummary: `${dateLabel} • ${daysSinceLabel}`,
  };
}

export function calculateVpdKpa(tempC: number | null, humidityPct: number | null) {
  if (tempC === null || humidityPct === null) {
    return null;
  }

  if (!Number.isFinite(tempC) || !Number.isFinite(humidityPct) || humidityPct <= 0 || humidityPct > 100) {
    return null;
  }

  const svp = 0.6108 * Math.exp((17.27 * tempC) / (tempC + 237.3));
  return Number((svp * (1 - humidityPct / 100)).toFixed(2));
}

export function getEvaporationBand(vpdKpa: number | null, windKph: number | null): WeatherInsightDay["evaporationBand"] {
  const vpd = vpdKpa ?? 0;
  const wind = windKph ?? 0;
  const score = vpd + wind * 0.03;

  if (score >= 2.1) {
    return "very-fast";
  }

  if (score >= 1.5) {
    return "fast";
  }

  if (score >= 1.0) {
    return "medium";
  }

  return "slow";
}

function resolveActivityTone(kind: ActivityKind, days: number | null): ActivityTone {
  if (days === null) {
    return "unknown";
  }

  if (kind === "watering") {
    if (days >= 4) {
      return "alert";
    }

    if (days >= 2) {
      return "warn";
    }

    return "ok";
  }

  if (days > 10) {
    return "alert";
  }

  if (days > 7) {
    return "warn";
  }

  return "ok";
}

function toneToIcon(tone: ActivityTone): ActivityInsight["icon"] {
  if (tone === "ok") {
    return "✅";
  }

  if (tone === "warn") {
    return "⚠️";
  }

  if (tone === "alert") {
    return "🚨";
  }

  return "•";
}

function buildHint(kind: ActivityKind, tone: ActivityTone) {
  if (tone === "unknown") {
    return kind === "watering" ? "ยังไม่เคยบันทึกรดน้ำ" : "ยังไม่เคยบันทึกการพ่นสาร";
  }

  if (kind === "watering") {
    if (tone === "alert") {
      return "หน้าดินน่าจะแห้งมาก ควรวางแผนรดน้ำทันที";
    }

    if (tone === "warn") {
      return "เริ่มแห้ง ควรตรวจความชื้นและเตรียมรดน้ำ";
    }

    return "ความชื้นยังอยู่ในโซนปกติ";
  }

  if (tone === "alert") {
    return "เลยช่วงคุ้มครองแล้ว ควรประเมินพ่นซ้ำ";
  }

  if (tone === "warn") {
    return "ใกล้หมดระยะคุ้มครอง เตรียมเช็กอาการ";
  }

  return "ยังอยู่ในระยะคุ้มครอง";
}

export function buildActivityInsight(kind: ActivityKind, lastAt: Date | null, now = new Date()): ActivityInsight {
  const daysSince = getElapsedDays(lastAt, now);
  const tone = resolveActivityTone(kind, daysSince);
  const dateSummary = formatActivityDateSummary(lastAt, now);

  return {
    kind,
    lastAt,
    dateLabel: dateSummary.dateLabel,
    daysSince,
    daysSinceLabel: dateSummary.daysSinceLabel,
    activityDateSummary: dateSummary.activityDateSummary,
    tone,
    icon: toneToIcon(tone),
    hint: buildHint(kind, tone),
  };
}

export function summarizeDryness(days: WeatherInsightDay[]) {
  if (days.length === 0) {
    return "ยังไม่มีข้อมูลอากาศ 7 วัน";
  }

  const totalVpd = days.reduce((sum, day) => sum + (day.vpdKpa ?? 0), 0);
  const totalWind = days.reduce((sum, day) => sum + (day.windKph ?? 0), 0);
  const avgVpd = totalVpd / days.length;
  const avgWind = totalWind / days.length;
  const band = getEvaporationBand(avgVpd, avgWind);

  if (band === "very-fast") {
    return "แนวโน้มแห้งเร็วมาก (VPD สูงและลมแรง) ควรเฝ้าความชื้นใกล้ชิด";
  }

  if (band === "fast") {
    return "แนวโน้มแห้งเร็ว ควรมีแผนรดน้ำสำรอง";
  }

  if (band === "medium") {
    return "การระเหยอยู่ระดับกลาง ติดตามตามรอบปกติ";
  }

  return "การระเหยค่อนข้างช้า ความชื้นน่าจะคงตัวได้ดี";
}
