import type {
  CompatibilityLevel,
  CustomerOrderRecord,
  PartConditionType,
  SparePart,
  TradeInConditionGrade,
} from '../types';

export interface SearchFilterCriteria {
  query?: string;
  categoryId?: string;
  conditionType?: PartConditionType | 'all';
  generation?: string;
  year?: number | null;
  vin?: string;
  onlyChinaOffer?: boolean;
  onlyMostRequested?: boolean;
}

export interface VinInspectionResult {
  isValidFormat: boolean;
  isHyundaiTucsonLikely: boolean;
  decodedYear: number | null;
  suggestedGeneration: string | null;
  reason: string;
}

const VIN_YEAR_MAP: Record<string, number> = {
  '4': 2004,
  '5': 2005,
  '6': 2006,
  '7': 2007,
  '8': 2008,
  '9': 2009,
  A: 2010,
  B: 2011,
  C: 2012,
  D: 2013,
  E: 2014,
  F: 2015,
  G: 2016,
  H: 2017,
  J: 2018,
  K: 2019,
  L: 2020,
  M: 2021,
  N: 2022,
  P: 2023,
  R: 2024,
  S: 2025,
  T: 2026,
};

export function inspectTucsonVin(rawVin: string): VinInspectionResult {
  const clean = rawVin.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!clean) {
    return {
      isValidFormat: false,
      isHyundaiTucsonLikely: false,
      decodedYear: null,
      suggestedGeneration: null,
      reason: 'empty',
    };
  }

  // Standard 17-char ISO 3779 VIN excludes I, O, Q
  const validIso = /^[A-HJ-NPR-Z0-9]{17}$/.test(clean);
  if (!validIso) {
    return {
      isValidFormat: false,
      isHyundaiTucsonLikely: false,
      decodedYear: null,
      suggestedGeneration: null,
      reason: 'invalid_length_or_chars',
    };
  }

  const wmi = clean.slice(0, 3);
  const hyundaiWmis = ['KM8', 'KMH', '5NM', 'TMA', 'LBE', 'MAL'];
  const isHyundaiTucsonLikely = hyundaiWmis.some((prefix) => wmi.startsWith(prefix));
  const yearChar = clean[9];
  const decodedYear = VIN_YEAR_MAP[yearChar] ?? null;

  let suggestedGeneration: string | null = null;
  if (decodedYear !== null) {
    if (decodedYear >= 2021) suggestedGeneration = 'NX4';
    else if (decodedYear >= 2015) suggestedGeneration = 'TL';
    else if (decodedYear >= 2010) suggestedGeneration = 'LM';
    else if (decodedYear >= 2004) suggestedGeneration = 'JM';
  }

  return {
    isValidFormat: true,
    isHyundaiTucsonLikely,
    decodedYear,
    suggestedGeneration,
    reason: isHyundaiTucsonLikely ? 'verified_hyundai_wmi' : 'non_hyundai_wmi',
  };
}

export function checkPartCompatibility(
  part: SparePart,
  criteria: { generation?: string; year?: number | null; vin?: string }
): { level: CompatibilityLevel; reasonKey: string } {
  const vinInfo = criteria.vin ? inspectTucsonVin(criteria.vin) : null;
  const effectiveYear = criteria.year || vinInfo?.decodedYear || null;
  const effectiveGen = criteria.generation || vinInfo?.suggestedGeneration || '';

  // Never confirm verified compatibility unless explicit generation or valid Hyundai VIN + year match
  if (!effectiveGen && !effectiveYear && (!vinInfo || !vinInfo.isValidFormat)) {
    return { level: 'unverified', reasonKey: 'select_model_or_vin' };
  }

  if (vinInfo && criteria.vin?.trim() && (!vinInfo.isValidFormat || !vinInfo.isHyundaiTucsonLikely)) {
    return { level: 'unverified', reasonKey: 'vin_unconfirmed' };
  }

  const gens = part.compatibleGenerations
    .split(',')
    .map((g) => g.trim().toUpperCase())
    .filter(Boolean);

  const genMatches = !effectiveGen || gens.includes(effectiveGen.toUpperCase());
  const yearMatches = !effectiveYear || (effectiveYear >= part.yearFrom && effectiveYear <= part.yearTo);

  if (!genMatches || !yearMatches) {
    return { level: 'unverified', reasonKey: 'mismatch' };
  }

  if (effectiveGen && effectiveYear) {
    return { level: 'verified', reasonKey: 'model_and_year_match' };
  }

  return { level: 'partial', reasonKey: 'partial_match_needs_vin' };
}

export function searchAndFilterParts(parts: SparePart[], criteria: SearchFilterCriteria): SparePart[] {
  const q = (criteria.query ?? '').trim().toLowerCase();
  const vinInfo = criteria.vin ? inspectTucsonVin(criteria.vin) : null;
  const effectiveYear = criteria.year ?? vinInfo?.decodedYear ?? null;
  const effectiveGen = criteria.generation || vinInfo?.suggestedGeneration || '';

  return parts.filter((part) => {
    if (criteria.categoryId && criteria.categoryId !== 'all' && part.categoryId !== criteria.categoryId) {
      return false;
    }
    if (criteria.conditionType && criteria.conditionType !== 'all' && part.conditionType !== criteria.conditionType) {
      return false;
    }
    if (criteria.onlyChinaOffer && !part.isChinaOffer) {
      return false;
    }
    if (criteria.onlyMostRequested && !part.isMostRequested) {
      return false;
    }
    if (effectiveGen) {
      const gens = part.compatibleGenerations.split(',').map((s) => s.trim().toUpperCase());
      if (!gens.includes(effectiveGen.toUpperCase())) return false;
    }
    if (effectiveYear && (effectiveYear < part.yearFrom || effectiveYear > part.yearTo)) {
      return false;
    }
    if (q) {
      const haystack = `${part.nameAr} ${part.nameEn} ${part.partNumber} ${part.brand} ${part.compatibleGenerations}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function calculateAdminProfitMetrics(orders: CustomerOrderRecord[]) {
  const activeOrders = orders.filter((o) => o.status !== 'cancelled');
  const totalRevenueUsd = activeOrders.reduce((sum, o) => sum + (Number(o.totalUsd) || 0), 0);
  const totalProfitUsd = activeOrders.reduce((sum, o) => sum + (Number(o.estimatedProfitUsd) || 0), 0);
  const deliveredCount = activeOrders.filter((o) => o.status === 'delivered').length;
  return {
    totalOrders: orders.length,
    activeOrdersCount: activeOrders.length,
    deliveredCount,
    totalRevenueUsd,
    totalProfitUsd,
  };
}

export function validateImportPayload(input: {
  customerName: string;
  customerPhone: string;
  partName: string;
  modelName: string;
  year: number;
  partNumber?: string;
  vin?: string;
  notes?: string;
}): string | null {
  if (!input.customerName.trim() || input.customerName.trim().length > 120) return 'invalid_name';
  if (input.customerPhone.trim().length < 4 || input.customerPhone.trim().length > 40) return 'invalid_phone';
  if (input.partName.trim().length < 2 || input.partName.trim().length > 160) return 'invalid_part_name';
  if (!input.modelName.trim() || input.modelName.trim().length > 100) return 'invalid_model';
  if (!Number.isInteger(input.year) || input.year < 2004 || input.year > 2035) return 'invalid_year';
  if (input.partNumber && input.partNumber.length > 64) return 'invalid_part_number';
  if (input.vin && input.vin.length > 32) return 'invalid_vin';
  if (input.notes && input.notes.length > 800) return 'invalid_notes';
  return null;
}

export function validateTradeInPayload(input: {
  customerName: string;
  customerPhone: string;
  oldPartName: string;
  partCategory: string;
  desiredPartName: string;
  modelName: string;
  year: number;
  conditionGrade: TradeInConditionGrade;
  conditionDescription: string;
}): string | null {
  if (!input.customerName.trim() || input.customerName.trim().length > 120) return 'invalid_name';
  if (input.customerPhone.trim().length < 4 || input.customerPhone.trim().length > 40) return 'invalid_phone';
  if (input.oldPartName.trim().length < 2 || input.oldPartName.trim().length > 160) return 'invalid_old_part';
  if (!input.partCategory.trim()) return 'invalid_category';
  if (input.desiredPartName.trim().length < 2 || input.desiredPartName.trim().length > 160) return 'invalid_desired_part';
  if (!input.modelName.trim()) return 'invalid_model';
  if (!Number.isInteger(input.year) || input.year < 2004 || input.year > 2035) return 'invalid_year';
  if (!['good', 'fair', 'needs_repair'].includes(input.conditionGrade)) return 'invalid_grade';
  if (input.conditionDescription.trim().length < 3 || input.conditionDescription.trim().length > 800) {
    return 'invalid_description';
  }
  return null;
}
