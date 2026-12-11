import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_SPARE_PARTS, PART_CATEGORIES } from '../data/tucsonCatalog';
import {
  calculateAdminProfitMetrics,
  checkPartCompatibility,
  inspectTucsonVin,
  searchAndFilterParts,
  validateImportPayload,
  validateTradeInPayload,
} from './catalogLogic';

test('catalog defines all 16 Hyundai Tucson spare parts categories', () => {
  assert.equal(PART_CATEGORIES.length, 16);
});

test('inspectTucsonVin decodes valid Hyundai Tucson 2022 VIN', () => {
  const res = inspectTucsonVin('KM8J33AL5NU123456');
  assert.equal(res.isValidFormat, true);
  assert.equal(res.isHyundaiTucsonLikely, true);
  assert.equal(res.decodedYear, 2022);
  assert.equal(res.suggestedGeneration, 'NX4');
});

test('inspectTucsonVin rejects invalid short VIN and avoids false confirmation', () => {
  const res = inspectTucsonVin('12345');
  assert.equal(res.isValidFormat, false);
  assert.equal(res.isHyundaiTucsonLikely, false);
});

test('checkPartCompatibility never marks unverified compatibility as verified', () => {
  const headlight = DEMO_SPARE_PARTS.find((p) => p.partNumber === '92102-N9110')!;
  assert.equal(checkPartCompatibility(headlight, {}).level, 'unverified');
  assert.equal(
    checkPartCompatibility(headlight, { generation: 'LM', year: 2013 }).level,
    'unverified'
  );
  assert.equal(
    checkPartCompatibility(headlight, { generation: 'NX4', year: 2023 }).level,
    'verified'
  );
});

test('searchAndFilterParts matches by Arabic/English text, Part Number, and category', () => {
  const byNumber = searchAndFilterParts(DEMO_SPARE_PARTS, { query: '58101-N9A00' });
  assert.equal(byNumber.length, 1);
  assert.equal(byNumber[0].categoryId, 'brakes');

  const byArabic = searchAndFilterParts(DEMO_SPARE_PARTS, { query: 'تيربو' });
  assert.equal(byArabic.length, 1);
  assert.equal(byArabic[0].categoryId, 'engine');
});

test('calculateAdminProfitMetrics excludes cancelled orders and computes real totals', () => {
  const metrics = calculateAdminProfitMetrics([
    {
      id: 'o1',
      userId: 'u1',
      customerName: 'A',
      customerPhone: '+249910000001',
      deliveryAddress: 'Khartoum',
      itemsCount: 1,
      itemsSummary: 'Brake Kit',
      totalUsd: 180,
      estimatedProfitUsd: 45,
      paymentMethod: 'cod',
      status: 'delivered',
    },
    {
      id: 'o2',
      userId: 'u2',
      customerName: 'B',
      customerPhone: '+249910000002',
      deliveryAddress: 'Omdurman',
      itemsCount: 1,
      itemsSummary: 'Headlight',
      totalUsd: 500,
      estimatedProfitUsd: 120,
      paymentMethod: 'cod',
      status: 'cancelled',
    },
  ]);
  assert.equal(metrics.activeOrdersCount, 1);
  assert.equal(metrics.totalRevenueUsd, 180);
  assert.equal(metrics.totalProfitUsd, 45);
});

test('validateImportPayload and validateTradeInPayload enforce strict constraints', () => {
  assert.equal(
    validateImportPayload({
      customerName: 'طارق',
      customerPhone: '+249918188716',
      partName: 'فلتر زيت',
      modelName: 'NX4',
      year: 2022,
    }),
    null
  );
  assert.equal(
    validateImportPayload({
      customerName: '',
      customerPhone: '+249918188716',
      partName: 'فلتر زيت',
      modelName: 'NX4',
      year: 2022,
    }),
    'invalid_name'
  );
  assert.equal(
    validateTradeInPayload({
      customerName: 'محمد',
      customerPhone: '+249918188716',
      oldPartName: 'دينمو قديم',
      partCategory: 'electrical',
      desiredPartName: 'دينمو جديد',
      modelName: 'TL',
      year: 2018,
      conditionGrade: 'fair',
      conditionDescription: 'يعمل ولكن يحتاج فحمات',
    }),
    null
  );
});
