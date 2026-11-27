import express from 'express';
import multer from 'multer';
import crypto from 'crypto';
import path from 'path';
import { db, UPLOADS_DIR } from '../db';
import { optionalAuth, rateLimit, requireAuth, type AuthedRequest } from '../auth';
import { mapDbProfileToClient, type DbProfileRow } from '../profileMapper';
import {
  calculateAgeFromDob,
  calculateBiodataCompletion,
  filterAndSortProfiles,
  parseHeightToInches,
  DEFAULT_FILTERS,
} from '../../src/utils/biodataLogic';
import { requiresStep8Payment, validatePaymentSubmission } from '../../src/utils/paymentHelpers';
import { getListingFeeConfig } from '../services/paymentSettings';
import type { ProfileFilters } from '../../src/types/matrimonial';

const router = express.Router();

// Configure safe disk storage for uploaded photographs (no Base64 in DB)
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const extMap: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
    };
    const ext = extMap[file.mimetype] || '.jpg';
    const randomName = `${Date.now()}_${crypto.randomBytes(8).toString('hex')}${ext}`;
    cb(null, randomName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.mimetype)) {
      cb(new Error('Only JPEG, PNG, and WEBP photographs are permitted.'));
      return;
    }
    cb(null, true);
  },
});

// Upload photograph endpoint
router.post('/uploads', requireAuth, rateLimit(20, 60_000), upload.single('photo'), (req: AuthedRequest, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No valid image file uploaded.' });
  }
  const resolved = path.resolve(req.file.path);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    return res.status(400).json({ error: 'Invalid upload path.' });
  }
  const url = `/uploads/${req.file.filename}`;
  return res.status(201).json({ url });
});

// Public approved & active profile discovery
router.get('/profiles', optionalAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT bp.*, COALESCE(u.account_status, 'ACTIVE') as account_status
       FROM biodata_profiles bp
       LEFT JOIN users u ON bp.user_id = u.id
       WHERE bp.status = 'APPROVED' AND COALESCE(u.account_status, 'ACTIVE') = 'ACTIVE'`
    )
    .all() as DbProfileRow[];

  let myProfileId: number | null = null;
  const connectedIds = new Set<number>();

  if (req.user) {
    const mine = db
      .prepare('SELECT id FROM biodata_profiles WHERE user_id = ?')
      .get(req.user.id) as { id: number } | undefined;
    if (mine) {
      myProfileId = mine.id;
      const accepted = db
        .prepare(
          `SELECT sender_profile_id, receiver_profile_id FROM interests
           WHERE status = 'ACCEPTED' AND (sender_profile_id = ? OR receiver_profile_id = ?)`
        )
        .all(mine.id, mine.id) as Array<{ sender_profile_id: number; receiver_profile_id: number }>;
      for (const rel of accepted) {
        connectedIds.add(rel.sender_profile_id === mine.id ? rel.receiver_profile_id : rel.sender_profile_id);
      }
    }
  }

  const mapped = rows.map((row) =>
    mapDbProfileToClient(row, {
      isOwner: Boolean(req.user && row.user_id === req.user.id),
      isAdmin: req.user?.role === 'ADMIN',
      isConnected: connectedIds.has(row.id) || (myProfileId !== null && row.id === myProfileId),
    })
  );

  const q = req.query;
  const filters: ProfileFilters = {
    ...DEFAULT_FILTERS,
    gender: q.gender === 'Bride' || q.gender === 'Groom' ? q.gender : 'ALL',
    search: typeof q.search === 'string' ? q.search : '',
    ageMin: q.ageMin ? Number(q.ageMin) : DEFAULT_FILTERS.ageMin,
    ageMax: q.ageMax ? Number(q.ageMax) : DEFAULT_FILTERS.ageMax,
    heightMinInches: q.heightMinInches ? Number(q.heightMinInches) : DEFAULT_FILTERS.heightMinInches,
    heightMaxInches: q.heightMaxInches ? Number(q.heightMaxInches) : DEFAULT_FILTERS.heightMaxInches,
    religion: typeof q.religion === 'string' && q.religion ? q.religion : 'ALL',
    community: typeof q.community === 'string' && q.community ? q.community : 'ALL',
    education: typeof q.education === 'string' && q.education ? q.education : 'ALL',
    occupation: typeof q.occupation === 'string' ? q.occupation : '',
    annualIncome: typeof q.annualIncome === 'string' && q.annualIncome ? q.annualIncome : 'ALL',
    location: typeof q.location === 'string' && q.location ? q.location : 'ALL',
    maritalStatus: typeof q.maritalStatus === 'string' && q.maritalStatus ? q.maritalStatus : 'ALL',
    verifiedOnly: q.verifiedOnly === 'true',
    recentlyJoinedOnly: q.recentlyJoinedOnly === 'true',
    sortBy:
      q.sortBy === 'recent' ||
      q.sortBy === 'age_asc' ||
      q.sortBy === 'age_desc' ||
      q.sortBy === 'views' ||
      q.sortBy === 'featured'
        ? q.sortBy
        : 'featured',
  };

  const filtered = filterAndSortProfiles(mapped, filters);
  const page = Math.max(1, Number(q.page) || 1);
  const pageSize = Math.min(24, Math.max(1, Number(q.pageSize) || 9));
  const total = filtered.length;
  const items = filtered.slice((page - 1) * pageSize, page * pageSize);

  res.json({
    profiles: items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  });
});

// Individual public biodata profile
router.get('/profiles/:id', optionalAuth, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid profile ID.' });
  }

  const row = db
    .prepare(
      `SELECT bp.*, COALESCE(u.account_status, 'ACTIVE') as account_status
       FROM biodata_profiles bp
       LEFT JOIN users u ON bp.user_id = u.id
       WHERE bp.id = ?`
    )
    .get(id) as DbProfileRow | undefined;

  if (!row) {
    return res.status(404).json({ error: 'Profile not found.' });
  }

  const isOwner = Boolean(req.user && row.user_id === req.user.id);
  const isAdmin = req.user?.role === 'ADMIN';

  if (!isOwner && !isAdmin && (row.status !== 'APPROVED' || row.account_status !== 'ACTIVE')) {
    return res.status(404).json({ error: 'This profile is currently unavailable.' });
  }

  let isConnected = false;
  if (req.user && !isOwner) {
    const mine = db
      .prepare('SELECT id FROM biodata_profiles WHERE user_id = ?')
      .get(req.user.id) as { id: number } | undefined;
    if (mine) {
      const rel = db
        .prepare(
          `SELECT id FROM interests
           WHERE status = 'ACCEPTED'
             AND ((sender_profile_id = ? AND receiver_profile_id = ?) OR (sender_profile_id = ? AND receiver_profile_id = ?))`
        )
        .get(mine.id, row.id, row.id, mine.id);
      isConnected = Boolean(rel);
    }
    db.prepare('UPDATE biodata_profiles SET views_count = views_count + 1 WHERE id = ?').run(row.id);
  }

  const profile = mapDbProfileToClient(row, { isOwner, isAdmin, isConnected });
  return res.json({ profile });
});

// Own biodata GET (for dashboard & wizard)
router.get('/biodata/me', requireAuth, (req: AuthedRequest, res) => {
  if (req.user!.role === 'ADMIN') {
    return res.status(400).json({ error: 'Admin accounts do not maintain personal biodatas.' });
  }

  let row = db.prepare('SELECT * FROM biodata_profiles WHERE user_id = ?').get(req.user!.id) as
    | DbProfileRow
    | undefined;

  if (!row) {
    const age = calculateAgeFromDob(req.user!.dob);
    const result = db
      .prepare(
        `INSERT INTO biodata_profiles (
          user_id, is_demo, status, full_name, gender, dob, age, completion_pct
        ) VALUES (?, 0, 'DRAFT', ?, ?, ?, ?, 15)`
      )
      .run(req.user!.id, req.user!.fullName, req.user!.gender, req.user!.dob, age);
    row = db.prepare('SELECT * FROM biodata_profiles WHERE id = ?').get(result.lastInsertRowid) as DbProfileRow;
  }

  const profile = mapDbProfileToClient(row, { isOwner: true });
  return res.json({ profile, paymentConfig: getListingFeeConfig() });
});

// Candidate Step 8 payment completion & optional immediate submission to Admin
router.post('/biodata/pay', requireAuth, rateLimit(20, 60_000), (req: AuthedRequest, res) => {
  if (req.user!.role === 'ADMIN') {
    return res.status(403).json({ error: 'Admin accounts cannot submit member payments.' });
  }

  const existing = db.prepare('SELECT * FROM biodata_profiles WHERE user_id = ?').get(req.user!.id) as
    | DbProfileRow
    | undefined;
  if (!existing) {
    return res.status(404).json({ error: 'Biodata record not found.' });
  }

  const { feeInr } = getListingFeeConfig();
  const submitAfterPay = Boolean(req.body?.submitAfterPay);

  if (submitAfterPay && existing.completion_pct < 70) {
    return res.status(400).json({
      error: 'Please complete all required biodata sections and upload a photo before submitting.',
    });
  }

  if (existing.payment_status === 'PAID') {
    if (submitAfterPay && existing.status !== 'PENDING' && existing.status !== 'APPROVED') {
      db.prepare(
        "UPDATE biodata_profiles SET status = 'PENDING', rejection_reason = NULL, updated_at = datetime('now') WHERE user_id = ?"
      ).run(req.user!.id);
      db.prepare(
        `INSERT INTO notifications (user_id, title, body, type, link)
         VALUES (?, 'Biodata Submitted for Review', 'Your biodata has been sent to our administrator for approval and listing.', 'STATUS', '/dashboard')`
      ).run(req.user!.id);
    }
    const current = db.prepare('SELECT * FROM biodata_profiles WHERE user_id = ?').get(req.user!.id) as DbProfileRow;
    return res.json({
      profile: mapDbProfileToClient(current, { isOwner: true }),
      alreadyPaid: true,
    });
  }

  const check = validatePaymentSubmission(req.body?.method, req.body?.detail);
  if (!check.valid) {
    return res.status(400).json({ error: check.error || 'Invalid payment details.' });
  }

  const paymentRef = `VIVAH-PAY-${Date.now().toString(36).toUpperCase()}-${crypto
    .randomBytes(2)
    .toString('hex')
    .toUpperCase()}`;

  const nextStatus = submitAfterPay ? 'PENDING' : existing.status;

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO payments (user_id, profile_id, amount_inr, payment_method, payment_ref, payer_detail, status)
       VALUES (?, ?, ?, ?, ?, ?, 'PAID')`
    ).run(req.user!.id, existing.id, feeInr, check.method, paymentRef, check.cleanDetail);

    db.prepare(
      `UPDATE biodata_profiles SET
         payment_status = 'PAID',
         payment_amount = ?,
         payment_ref = ?,
         paid_at = datetime('now'),
         status = ?,
         rejection_reason = CASE WHEN ? = 'PENDING' THEN NULL ELSE rejection_reason END,
         updated_at = datetime('now')
       WHERE id = ?`
    ).run(feeInr, paymentRef, nextStatus, nextStatus, existing.id);

    db.prepare(
      `INSERT INTO notifications (user_id, title, body, type, link)
       VALUES (?, ?, ?, 'PAYMENT', '/dashboard')`
    ).run(
      req.user!.id,
      submitAfterPay ? 'Payment Confirmed & Biodata Submitted' : 'Listing Fee Payment Confirmed',
      submitAfterPay
        ? `Payment of ₹${feeInr.toLocaleString('en-IN')} (${paymentRef}) received. Your profile is now with our administrator for approval and listing.`
        : `Payment of ₹${feeInr.toLocaleString('en-IN')} (${paymentRef}) received.`
    );
  });

  tx();

  const updated = db.prepare('SELECT * FROM biodata_profiles WHERE user_id = ?').get(req.user!.id) as DbProfileRow;
  return res.status(201).json({
    profile: mapDbProfileToClient(updated, { isOwner: true }),
    payment: {
      paymentRef,
      amountInr: feeInr,
      paymentMethod: check.method,
      payerDetail: check.cleanDetail,
      status: 'PAID',
    },
  });
});

// Own biodata PUT (auto-save or submit for admin approval)
router.put('/biodata/me', requireAuth, (req: AuthedRequest, res) => {
  if (req.user!.role === 'ADMIN') {
    return res.status(403).json({ error: 'Admin accounts cannot submit user biodata.' });
  }

  const body = req.body || {};
  const existing = db.prepare('SELECT * FROM biodata_profiles WHERE user_id = ?').get(req.user!.id) as
    | DbProfileRow
    | undefined;
  if (!existing) {
    return res.status(404).json({ error: 'Biodata record not found.' });
  }

  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : existing.full_name;
  const dob = typeof body.dob === 'string' && body.dob ? body.dob : existing.dob;
  const age = calculateAgeFromDob(dob) || existing.age;
  const height = typeof body.height === 'string' ? body.height : existing.height;
  const heightInches = parseHeightToInches(height) || existing.height_inches;
  const hobbies = Array.isArray(body.hobbies) ? body.hobbies.map(String) : JSON.parse(existing.hobbies_json || '[]');
  const languagesKnown = Array.isArray(body.languagesKnown)
    ? body.languagesKnown.map(String)
    : JSON.parse(existing.languages_known_json || '[]');
  const photos = Array.isArray(body.photos) ? body.photos.map(String) : JSON.parse(existing.photos_json || '[]');
  const primaryPhoto = typeof body.primaryPhoto === 'string' ? body.primaryPhoto : existing.primary_photo;

  const mergedForScore = {
    fullName,
    dob,
    height,
    maritalStatus: body.maritalStatus ?? existing.marital_status,
    motherTongue: body.motherTongue ?? existing.mother_tongue,
    religion: body.religion ?? existing.religion,
    about: body.about ?? existing.about,
    hobbies,
    education: body.education ?? existing.education,
    occupation: body.occupation ?? existing.occupation,
    annualIncome: body.annualIncome ?? existing.annual_income,
    workLocation: body.workLocation ?? existing.work_location,
    fatherName: body.fatherName ?? existing.father_name,
    motherName: body.motherName ?? existing.mother_name,
    familyLocation: body.familyLocation ?? existing.family_location,
    diet: body.diet ?? existing.diet,
    languagesKnown,
    prefLocation: body.prefLocation ?? existing.pref_location,
    primaryPhoto,
  };
  const { percentage } = calculateBiodataCompletion(mergedForScore);

  const submitForApproval = Boolean(body.submitForApproval);
  let nextStatus = existing.status;
  if (submitForApproval) {
    if (percentage < 70) {
      return res.status(400).json({
        error: 'Please complete all required biodata sections and upload a photo before submitting.',
      });
    }
    const { feeInr } = getListingFeeConfig();
    if (requiresStep8Payment(feeInr, existing.payment_status)) {
      return res.status(402).json({
        error: `Please complete the ₹${feeInr.toLocaleString('en-IN')} listing payment at Step 8 before submitting for administrator approval.`,
      });
    }
    nextStatus = 'PENDING';
  }

  const photoVis =
    body.photoVisibility === 'PUBLIC' ||
    body.photoVisibility === 'CONNECTIONS' ||
    body.photoVisibility === 'PRIVATE'
      ? body.photoVisibility
      : existing.photo_visibility;

  db.prepare(`
    UPDATE biodata_profiles SET
      status = @status,
      completion_pct = @completion_pct,
      hide_contact = @hide_contact,
      photo_visibility = @photo_visibility,
      full_name = @full_name,
      dob = @dob,
      age = @age,
      height = @height,
      height_inches = @height_inches,
      weight = @weight,
      marital_status = @marital_status,
      mother_tongue = @mother_tongue,
      managed_by = @managed_by,
      religion = @religion,
      community = @community,
      sub_community = @sub_community,
      about = @about,
      personality = @personality,
      hobbies_json = @hobbies_json,
      education = @education,
      college = @college,
      occupation = @occupation,
      company = @company,
      annual_income = @annual_income,
      work_location = @work_location,
      father_name = @father_name,
      father_occupation = @father_occupation,
      mother_name = @mother_name,
      mother_occupation = @mother_occupation,
      brothers = @brothers,
      sisters = @sisters,
      family_type = @family_type,
      family_values = @family_values,
      family_location = @family_location,
      diet = @diet,
      smoking = @smoking,
      drinking = @drinking,
      languages_known_json = @languages_known_json,
      lifestyle_notes = @lifestyle_notes,
      pref_age_min = @pref_age_min,
      pref_age_max = @pref_age_max,
      pref_height_min = @pref_height_min,
      pref_height_max = @pref_height_max,
      pref_education = @pref_education,
      pref_occupation = @pref_occupation,
      pref_location = @pref_location,
      pref_religion = @pref_religion,
      pref_expectations = @pref_expectations,
      primary_photo = @primary_photo,
      photos_json = @photos_json,
      updated_at = datetime('now')
    WHERE user_id = @user_id
  `).run({
    user_id: req.user!.id,
    status: nextStatus,
    completion_pct: percentage,
    hide_contact: body.hideContact !== undefined ? (body.hideContact ? 1 : 0) : existing.hide_contact,
    photo_visibility: photoVis,
    full_name: fullName,
    dob,
    age,
    height,
    height_inches: heightInches,
    weight: body.weight ?? existing.weight,
    marital_status: body.maritalStatus ?? existing.marital_status,
    mother_tongue: body.motherTongue ?? existing.mother_tongue,
    managed_by: body.managedBy ?? existing.managed_by,
    religion: body.religion ?? existing.religion,
    community: body.community ?? existing.community,
    sub_community: body.subCommunity ?? existing.sub_community,
    about: body.about ?? existing.about,
    personality: body.personality ?? existing.personality,
    hobbies_json: JSON.stringify(hobbies),
    education: body.education ?? existing.education,
    college: body.college ?? existing.college,
    occupation: body.occupation ?? existing.occupation,
    company: body.company ?? existing.company,
    annual_income: body.annualIncome ?? existing.annual_income,
    work_location: body.workLocation ?? existing.work_location,
    father_name: body.fatherName ?? existing.father_name,
    father_occupation: body.fatherOccupation ?? existing.father_occupation,
    mother_name: body.motherName ?? existing.mother_name,
    mother_occupation: body.motherOccupation ?? existing.mother_occupation,
    brothers: Number.isFinite(Number(body.brothers)) ? Number(body.brothers) : existing.brothers,
    sisters: Number.isFinite(Number(body.sisters)) ? Number(body.sisters) : existing.sisters,
    family_type: body.familyType ?? existing.family_type,
    family_values: body.familyValues ?? existing.family_values,
    family_location: body.familyLocation ?? existing.family_location,
    diet: body.diet ?? existing.diet,
    smoking: body.smoking ?? existing.smoking,
    drinking: body.drinking ?? existing.drinking,
    languages_known_json: JSON.stringify(languagesKnown),
    lifestyle_notes: body.lifestyleNotes ?? existing.lifestyle_notes,
    pref_age_min: Number(body.prefAgeMin) || existing.pref_age_min,
    pref_age_max: Number(body.prefAgeMax) || existing.pref_age_max,
    pref_height_min: body.prefHeightMin ?? existing.pref_height_min,
    pref_height_max: body.prefHeightMax ?? existing.pref_height_max,
    pref_education: body.prefEducation ?? existing.pref_education,
    pref_occupation: body.prefOccupation ?? existing.pref_occupation,
    pref_location: body.prefLocation ?? existing.pref_location,
    pref_religion: body.prefReligion ?? existing.pref_religion,
    pref_expectations: body.prefExpectations ?? existing.pref_expectations,
    primary_photo: primaryPhoto,
    photos_json: JSON.stringify(photos),
  });

  if (submitForApproval) {
    db.prepare(
      `INSERT INTO notifications (user_id, title, body, type, link)
       VALUES (?, 'Biodata Submitted for Review', 'Our editorial concierge team will review your profile shortly.', 'STATUS', '/dashboard')`
    ).run(req.user!.id);
  }

  const updated = db.prepare('SELECT * FROM biodata_profiles WHERE user_id = ?').get(req.user!.id) as DbProfileRow;
  return res.json({ profile: mapDbProfileToClient(updated, { isOwner: true }) });
});

export default router;
