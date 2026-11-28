import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAgeFromDob,
  calculateBiodataCompletion,
  validateBiodataStep,
  parseHeightToInches,
  formatHeightFromInches,
  filterAndSortProfiles,
  DEFAULT_FILTERS,
} from './biodataLogic';
import { sanitizeChatHistory, validateChatMessage } from './chatHelpers';
import type { BiodataProfile } from '../types/matrimonial';

test('calculateAgeFromDob computes exact age across birthday boundaries', () => {
  const ref = new Date(2026, 10, 26); // Nov 26, 2026
  assert.equal(calculateAgeFromDob('1998-11-26', ref), 28);
  assert.equal(calculateAgeFromDob('1998-11-27', ref), 27);
  assert.equal(calculateAgeFromDob('1995-03-15', ref), 31);
  assert.equal(calculateAgeFromDob('', ref), 0);
});

test('height parsing and formatting roundtrip cleanly', () => {
  assert.equal(parseHeightToInches(`5'6"`), 66);
  assert.equal(parseHeightToInches(`6'1"`), 73);
  assert.equal(formatHeightFromInches(66), `5'6"`);
  assert.equal(formatHeightFromInches(73), `6'1"`);
});

test('calculateBiodataCompletion returns accurate percentage and missing fields', () => {
  const empty = calculateBiodataCompletion({});
  assert.equal(empty.percentage, 0);
  assert.equal(empty.missingFields.length, 19);

  const partial = calculateBiodataCompletion({
    fullName: 'Ananya Sharma',
    dob: '1998-05-12',
    height: `5'5"`,
    maritalStatus: 'Never Married',
    motherTongue: 'Hindi',
    religion: 'Hindu',
    about: 'Architect with a deep appreciation for heritage design and classical music.',
    hobbies: ['Classical Music', 'Architecture'],
  });
  assert.equal(partial.percentage, Math.round((8 / 19) * 100));
  assert.ok(!partial.missingFields.includes('Full Name'));
  assert.ok(partial.missingFields.includes('Profile Photograph'));
});

test('validateBiodataStep catches under-age and missing required fields', () => {
  const step1Errs = validateBiodataStep(1, {
    fullName: '',
    gender: 'Groom',
    dob: '2008-01-01',
  });
  assert.ok(step1Errs.fullName);
  assert.ok(step1Errs.dob?.includes('21'));

  const step7Errs = validateBiodataStep(7, { primaryPhoto: '' });
  assert.ok(step7Errs.primaryPhoto);
});

test('filterAndSortProfiles filters by gender, religion, search, and sorts correctly', () => {
  const baseProfile: BiodataProfile = {
    id: 1,
    userId: null,
    isDemo: true,
    status: 'APPROVED',
    verified: true,
    featured: true,
    viewsCount: 120,
    completionPct: 100,
    hideContact: true,
    photoVisibility: 'PUBLIC',
    fullName: 'Ananya Deshmukh',
    gender: 'Bride',
    dob: '1998-04-12',
    age: 28,
    height: `5'5"`,
    heightInches: 65,
    maritalStatus: 'Never Married',
    motherTongue: 'Marathi',
    managedBy: 'Self',
    religion: 'Hindu',
    community: 'Maratha',
    about: 'Urban conservation architect based in Mumbai.',
    personality: 'Warm, grounded',
    hobbies: ['Sketching'],
    education: 'M.Arch, CEPT',
    college: 'CEPT University',
    occupation: 'Principal Architect',
    company: 'Studio Heritage',
    annualIncome: '₹35L – ₹50L',
    workLocation: 'Mumbai',
    fatherName: 'Rajesh Deshmukh',
    fatherOccupation: 'Surgeon',
    motherName: 'Kavita Deshmukh',
    motherOccupation: 'Professor',
    brothers: 1,
    sisters: 0,
    familyType: 'Nuclear',
    familyValues: 'Moderate',
    familyLocation: 'Pune',
    diet: 'Vegetarian',
    smoking: 'No',
    drinking: 'Never',
    languagesKnown: ['English', 'Marathi', 'Hindi'],
    prefAgeMin: 28,
    prefAgeMax: 33,
    prefHeightMin: `5'9"`,
    prefHeightMax: `6'3"`,
    prefEducation: 'Masters',
    prefOccupation: 'Any',
    prefLocation: 'Mumbai, Pune',
    prefReligion: 'Hindu',
    prefExpectations: 'Kindness and intellectual curiosity.',
    primaryPhoto: '/photo1.jpg',
    photos: ['/photo1.jpg'],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const secondProfile: BiodataProfile = {
    ...baseProfile,
    id: 2,
    fullName: 'Aarav Malhotra',
    gender: 'Groom',
    age: 31,
    height: `5'11"`,
    heightInches: 71,
    religion: 'Sikh',
    community: 'Khatri',
    workLocation: 'New Delhi',
    verified: false,
    featured: false,
    viewsCount: 300,
  };

  const onlyBrides = filterAndSortProfiles([baseProfile, secondProfile], {
    ...DEFAULT_FILTERS,
    gender: 'Bride',
  });
  assert.equal(onlyBrides.length, 1);
  assert.equal(onlyBrides[0].fullName, 'Ananya Deshmukh');

  const searchDelhi = filterAndSortProfiles([baseProfile, secondProfile], {
    ...DEFAULT_FILTERS,
    search: 'Delhi',
  });
  assert.equal(searchDelhi.length, 1);
  assert.equal(searchDelhi[0].fullName, 'Aarav Malhotra');

  const sortedViews = filterAndSortProfiles([baseProfile, secondProfile], {
    ...DEFAULT_FILTERS,
    sortBy: 'views',
  });
  assert.equal(sortedViews[0].id, 2);
});

test('validateChatMessage enforces non-empty and max length bounds', () => {
  assert.equal(validateChatMessage('   ').valid, false);
  assert.equal(validateChatMessage(null).valid, false);
  const ok = validateChatMessage('  How do I create a biodata?  ');
  assert.equal(ok.valid, true);
  assert.equal(ok.cleaned, 'How do I create a biodata?');
  const tooLong = validateChatMessage('a'.repeat(1005));
  assert.equal(tooLong.valid, false);
});

test('sanitizeChatHistory filters invalid entries and caps turn count', () => {
  const mixed = [
    { role: 'system', text: 'ignore' },
    { role: 'user', text: '   ' },
    ...Array.from({ length: 12 }, (_, idx) => ({
      role: idx % 2 === 0 ? 'user' : 'model',
      text: `Turn ${idx}`,
    })),
  ];
  const sanitized = sanitizeChatHistory(mixed);
  assert.equal(sanitized.length, 10);
  assert.equal(sanitized[0].text, 'Turn 2');
  assert.equal(sanitized[9].text, 'Turn 11');
});

test('parseSseBuffer handles split chunks and multiple SSE frames', async () => {
  const { parseSseBuffer } = await import('./chatHelpers');
  const first = parseSseBuffer('data: {"delta":"Namaste"}\n\ndata: {"del');
  assert.equal(first.events.length, 1);
  assert.equal(first.events[0].delta, 'Namaste');
  assert.equal(first.remainder, 'data: {"del');

  const second = parseSseBuffer(`${first.remainder}ta":" world"}\n\ndata: {"done":true}\n\n`);
  assert.equal(second.events.length, 2);
  assert.equal(second.events[0].delta, ' world');
  assert.equal(second.events[1].done, true);
  assert.equal(second.remainder, '');
});

test('paymentHelpers validates listing fee, step adjustments, and Step 8 gating', async () => {
  const {
    normalizeListingFee,
    stepListingFee,
    validatePaymentSubmission,
    requiresStep8Payment,
    formatInr,
  } = await import('./paymentHelpers');

  assert.deepEqual(normalizeListingFee(0), { valid: true, feeInr: 0 });
  assert.deepEqual(normalizeListingFee('1500'), { valid: true, feeInr: 1500 });
  assert.equal(normalizeListingFee(-10).valid, false);
  assert.equal(normalizeListingFee(99.5).valid, false);
  assert.equal(stepListingFee(999, 100), 1099);
  assert.equal(stepListingFee(50, -100), 0);
  assert.equal(formatInr(1500), '₹1,500');

  assert.equal(validatePaymentSubmission('UPI', 'invalid-upi').valid, false);
  assert.equal(validatePaymentSubmission('UPI', 'ananya.sharma@okaxis').valid, true);
  assert.equal(validatePaymentSubmission('CARD', 'Ananya · 4242').valid, true);
  assert.equal(validatePaymentSubmission('NETBANKING', 'HDFC Bank').valid, true);

  assert.equal(requiresStep8Payment(999, 'UNPAID'), true);
  assert.equal(requiresStep8Payment(999, 'PAID'), false);
  assert.equal(requiresStep8Payment(0, 'UNPAID'), false);
});

test('generateRosePetals produces smooth, bounded, staggered rose petals and leaves', async () => {
  const { generateRosePetals } = await import('./petalConfig');
  const petals = generateRosePetals(24);
  assert.equal(petals.length, 24);

  const leafCount = petals.filter(
    (p) => p.variant === 'rose-leaf' || p.variant === 'rose-leaf-curled'
  ).length;
  const hasSerratedLeaf = petals.some((p) => p.variant === 'rose-leaf');
  const hasCurledLeaf = petals.some((p) => p.variant === 'rose-leaf-curled');
  const hasPetal = petals.some(
    (p) => p.variant !== 'rose-leaf' && p.variant !== 'rose-leaf-curled'
  );
  assert.ok(leafCount >= 6);
  assert.equal(hasSerratedLeaf, true);
  assert.equal(hasCurledLeaf, true);
  assert.equal(hasPetal, true);

  for (const p of petals) {
    assert.ok(p.leftPercent >= 1 && p.leftPercent <= 97);
    assert.ok(p.fallDurationSec >= 10 && p.fallDurationSec <= 18);
    assert.ok(p.delaySec <= 0 && p.delaySec >= -p.fallDurationSec);
    assert.ok(p.opacity > 0.4 && p.opacity <= 0.92);
    assert.ok(p.baseColor.startsWith('#'));
  }
});

test('scrollHelpers controls back-to-top visibility and falling rose petal pause/resume', async () => {
  const { SCROLL_TOP_THRESHOLD_PX, isPageScrolled, shouldRosesFall } = await import('./scrollHelpers');
  assert.equal(SCROLL_TOP_THRESHOLD_PX, 16);

  assert.equal(isPageScrolled(0), false);
  assert.equal(shouldRosesFall(0), true);

  assert.equal(isPageScrolled(16), false);
  assert.equal(shouldRosesFall(16), true);

  assert.equal(isPageScrolled(17), true);
  assert.equal(shouldRosesFall(17), false);

  assert.equal(isPageScrolled(480), true);
  assert.equal(shouldRosesFall(480), false);

  assert.equal(isPageScrolled(-5), false);
  assert.equal(isPageScrolled(Number.NaN), false);
});

test('introConfig enforces 2 to 3 second total duration and respects reduced motion', async () => {
  const {
    INTRO_DISPLAY_DURATION_MS,
    INTRO_EXIT_DURATION_MS,
    getIntroTotalDurationMs,
    shouldShowIntro,
  } = await import('./introConfig');

  assert.ok(INTRO_DISPLAY_DURATION_MS >= 1800 && INTRO_DISPLAY_DURATION_MS <= 2600);
  assert.ok(INTRO_EXIT_DURATION_MS >= 300 && INTRO_EXIT_DURATION_MS <= 800);
  const total = getIntroTotalDurationMs();
  assert.ok(total >= 2000 && total <= 3000, `Expected 2-3s total intro duration, got ${total}ms`);

  assert.equal(shouldShowIntro(false), true);
  assert.equal(shouldShowIntro(true), false);
});

