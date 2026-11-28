import express from 'express';
import { db } from '../db';
import { requireAdmin, type AuthedRequest } from '../auth';
import { mapDbProfileToClient, type DbProfileRow } from '../profileMapper';
import { DEFAULT_HOMEPAGE_CONTENT } from '../seed';
import { isChatbotEnabled, setChatbotEnabled } from './chat';
import { getListingFeeConfig, setListingFeeConfig } from '../services/paymentSettings';
import { isFallingRosesEnabled, setFallingRosesEnabled } from '../services/siteSettings';
import { normalizeListingFee } from '../../src/utils/paymentHelpers';

const router = express.Router();

function logAdminAction(
  adminId: number,
  action: string,
  targetType: string,
  targetId: string | number,
  details: string
) {
  db.prepare(
    `INSERT INTO admin_logs (admin_id, action, target_type, target_id, details)
     VALUES (?, ?, ?, ?, ?)`
  ).run(adminId, action, targetType, String(targetId), details);
}

// Overview Metrics + Analytics Series
router.get('/overview', requireAdmin, (_req, res) => {
  const totalMembers = (db.prepare("SELECT COUNT(*) as c FROM biodata_profiles").get() as { c: number }).c;
  const totalBrides = (
    db.prepare("SELECT COUNT(*) as c FROM biodata_profiles WHERE gender = 'Bride'").get() as { c: number }
  ).c;
  const totalGrooms = (
    db.prepare("SELECT COUNT(*) as c FROM biodata_profiles WHERE gender = 'Groom'").get() as { c: number }
  ).c;
  const pendingApprovals = (
    db.prepare("SELECT COUNT(*) as c FROM biodata_profiles WHERE status = 'PENDING'").get() as { c: number }
  ).c;
  const approvedProfiles = (
    db.prepare("SELECT COUNT(*) as c FROM biodata_profiles WHERE status = 'APPROVED'").get() as { c: number }
  ).c;
  const rejectedProfiles = (
    db.prepare("SELECT COUNT(*) as c FROM biodata_profiles WHERE status = 'REJECTED'").get() as { c: number }
  ).c;
  const verifiedProfiles = (
    db.prepare('SELECT COUNT(*) as c FROM biodata_profiles WHERE verified = 1').get() as { c: number }
  ).c;
  const reportedAccounts = (
    db.prepare("SELECT COUNT(*) as c FROM profile_reports WHERE status = 'OPEN'").get() as { c: number }
  ).c;
  const newRegistrations = (
    db
      .prepare("SELECT COUNT(*) as c FROM users WHERE role != 'ADMIN' AND created_at >= datetime('now', '-7 days')")
      .get() as { c: number }
  ).c;
  const totalInterests = (db.prepare('SELECT COUNT(*) as c FROM interests').get() as { c: number }).c;
  const paymentAgg = db
    .prepare("SELECT COUNT(*) as cnt, COALESCE(SUM(amount_inr), 0) as total FROM payments WHERE status = 'PAID'")
    .get() as { cnt: number; total: number };

  // Breakdown by religion for interactive analytics chart
  const religionBreakdown = db
    .prepare(
      `SELECT CASE WHEN religion = '' THEN 'Unspecified' ELSE religion END as label, COUNT(*) as value
       FROM biodata_profiles GROUP BY label ORDER BY value DESC`
    )
    .all() as Array<{ label: string; value: number }>;

  const statusBreakdown = [
    { label: 'Approved', value: approvedProfiles },
    { label: 'Pending', value: pendingApprovals },
    { label: 'Rejected', value: rejectedProfiles },
    {
      label: 'Draft',
      value: (db.prepare("SELECT COUNT(*) as c FROM biodata_profiles WHERE status = 'DRAFT'").get() as { c: number }).c,
    },
  ];

  res.json({
    metrics: {
      totalMembers,
      totalBrides,
      totalGrooms,
      pendingApprovals,
      approvedProfiles,
      rejectedProfiles,
      verifiedProfiles,
      reportedAccounts,
      newRegistrations,
      totalInterests,
      paidProfiles: paymentAgg.cnt,
      totalRevenueInr: paymentAgg.total,
    },
    charts: {
      religionBreakdown,
      statusBreakdown,
    },
  });
});

// List all members & profiles with optional filtering
router.get('/members', requireAdmin, (req, res) => {
  const rows = db
    .prepare(
      `SELECT bp.*, u.email as user_email, u.mobile as user_mobile,
              COALESCE(u.account_status, 'ACTIVE') as account_status,
              u.created_at as user_created_at
       FROM biodata_profiles bp
       LEFT JOIN users u ON bp.user_id = u.id
       ORDER BY bp.updated_at DESC`
    )
    .all() as Array<
      DbProfileRow & { user_email?: string; user_mobile?: string; user_created_at?: string }
    >;

  const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'ALL';
  const genderFilter = typeof req.query.gender === 'string' ? req.query.gender : 'ALL';
  const verifiedOnly = req.query.verified === 'true';

  const items = rows
    .filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (genderFilter !== 'ALL' && r.gender !== genderFilter) return false;
      if (verifiedOnly && r.verified !== 1) return false;
      return true;
    })
    .map((r) => ({
      ...mapDbProfileToClient(r, { isAdmin: true }),
      email: r.user_email || (r.is_demo ? 'demo-concierge@vivah.com' : ''),
      mobile: r.user_mobile || (r.is_demo ? 'Demo Record' : ''),
      registeredAt: r.user_created_at || r.created_at,
    }));

  res.json({ members: items });
});

// Moderate a profile: approve, reject, request corrections, verify, feature, or edit fields
router.patch('/profiles/:id/moderate', requireAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM biodata_profiles WHERE id = ?').get(id) as DbProfileRow | undefined;
  if (!existing) {
    return res.status(404).json({ error: 'Profile not found.' });
  }

  const { action, reason, edits } = req.body || {};

  if (action === 'APPROVE') {
    db.prepare("UPDATE biodata_profiles SET status = 'APPROVED', rejection_reason = NULL, updated_at = datetime('now') WHERE id = ?").run(id);
    logAdminAction(req.user!.id, 'APPROVE_PROFILE', 'PROFILE', id, `Approved profile for ${existing.full_name}`);
    if (existing.user_id) {
      db.prepare(
        `INSERT INTO notifications (user_id, title, body, type, link)
         VALUES (?, 'Biodata Approved', 'Your biodata is now live in the Vivah directory.', 'APPROVAL', '/dashboard')`
      ).run(existing.user_id);
    }
  } else if (action === 'REJECT') {
    const cleanReason = typeof reason === 'string' && reason.trim() ? reason.trim() : 'Profile guidelines not met.';
    db.prepare("UPDATE biodata_profiles SET status = 'REJECTED', rejection_reason = ?, updated_at = datetime('now') WHERE id = ?").run(
      cleanReason,
      id
    );
    logAdminAction(req.user!.id, 'REJECT_PROFILE', 'PROFILE', id, `Rejected ${existing.full_name}: ${cleanReason}`);
    if (existing.user_id) {
      db.prepare(
        `INSERT INTO notifications (user_id, title, body, type, link)
         VALUES (?, 'Biodata Requires Attention', ?, 'REJECTION', '/biodata/create')`
      ).run(existing.user_id, cleanReason);
    }
  } else if (action === 'REQUEST_CORRECTIONS') {
    const cleanReason =
      typeof reason === 'string' && reason.trim() ? reason.trim() : 'Please update incomplete details.';
    db.prepare(
      "UPDATE biodata_profiles SET status = 'CORRECTIONS_NEEDED', rejection_reason = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(cleanReason, id);
    logAdminAction(req.user!.id, 'REQUEST_CORRECTIONS', 'PROFILE', id, cleanReason);
    if (existing.user_id) {
      db.prepare(
        `INSERT INTO notifications (user_id, title, body, type, link)
         VALUES (?, 'Corrections Requested', ?, 'CORRECTION', '/biodata/create')`
      ).run(existing.user_id, cleanReason);
    }
  } else if (action === 'TOGGLE_VERIFY') {
    const next = existing.verified === 1 ? 0 : 1;
    db.prepare("UPDATE biodata_profiles SET verified = ?, updated_at = datetime('now') WHERE id = ?").run(next, id);
    logAdminAction(
      req.user!.id,
      next ? 'VERIFY_PROFILE' : 'UNVERIFY_PROFILE',
      'PROFILE',
      id,
      `${next ? 'Verified' : 'Removed verification for'} ${existing.full_name}`
    );
  } else if (action === 'TOGGLE_FEATURE') {
    const next = existing.featured === 1 ? 0 : 1;
    db.prepare("UPDATE biodata_profiles SET featured = ?, updated_at = datetime('now') WHERE id = ?").run(next, id);
    logAdminAction(
      req.user!.id,
      next ? 'FEATURE_PROFILE' : 'UNFEATURE_PROFILE',
      'PROFILE',
      id,
      `${next ? 'Featured' : 'Unfeatured'} ${existing.full_name}`
    );
  } else if (action === 'EDIT_FIELDS' && edits && typeof edits === 'object') {
    db.prepare(
      `UPDATE biodata_profiles SET
         full_name = COALESCE(@full_name, full_name),
         about = COALESCE(@about, about),
         occupation = COALESCE(@occupation, occupation),
         work_location = COALESCE(@work_location, work_location),
         updated_at = datetime('now')
       WHERE id = @id`
    ).run({
      id,
      full_name: typeof edits.fullName === 'string' ? edits.fullName.trim() : null,
      about: typeof edits.about === 'string' ? edits.about.trim() : null,
      occupation: typeof edits.occupation === 'string' ? edits.occupation.trim() : null,
      work_location: typeof edits.workLocation === 'string' ? edits.workLocation.trim() : null,
    });
    logAdminAction(
      req.user!.id,
      'ADMIN_EDIT_PROFILE',
      'PROFILE',
      id,
      `Edited biodata fields for ${existing.full_name}`
    );
  } else {
    return res.status(400).json({ error: 'Unsupported moderation action.' });
  }

  const updated = db.prepare('SELECT * FROM biodata_profiles WHERE id = ?').get(id) as DbProfileRow;
  res.json({ profile: mapDbProfileToClient(updated, { isAdmin: true }) });
});

// Account suspend / activate / delete
router.patch('/members/:userId/status', requireAdmin, (req: AuthedRequest, res) => {
  const userId = Number(req.params.userId);
  const status = req.body?.status;
  if (status !== 'ACTIVE' && status !== 'SUSPENDED' && status !== 'DELETED') {
    return res.status(400).json({ error: 'Invalid account status.' });
  }
  const user = db.prepare('SELECT id, full_name, role FROM users WHERE id = ?').get(userId) as
    | { id: number; full_name: string; role: string }
    | undefined;
  if (!user || user.role === 'ADMIN') {
    return res.status(404).json({ error: 'Member user not found.' });
  }
  db.prepare('UPDATE users SET account_status = ? WHERE id = ?').run(status, userId);
  logAdminAction(req.user!.id, `SET_ACCOUNT_${status}`, 'USER', userId, `Updated ${user.full_name} to ${status}`);
  res.json({ ok: true, status });
});

// Delete a profile permanently (demo or real)
router.delete('/profiles/:id', requireAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id, full_name FROM biodata_profiles WHERE id = ?').get(id) as
    | { id: number; full_name: string }
    | undefined;
  if (!existing) {
    return res.status(404).json({ error: 'Profile not found.' });
  }
  db.prepare('DELETE FROM biodata_profiles WHERE id = ?').run(id);
  logAdminAction(req.user!.id, 'DELETE_PROFILE', 'PROFILE', id, `Deleted profile for ${existing.full_name}`);
  res.json({ ok: true });
});

// Reports management
router.get('/reports', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT r.*, u.full_name as reporter_name, bp.full_name as target_name
       FROM profile_reports r
       LEFT JOIN users u ON r.reporter_id = u.id
       LEFT JOIN biodata_profiles bp ON r.target_profile_id = bp.id
       ORDER BY r.id DESC`
    )
    .all() as Array<{
      id: number;
      reporter_id: number;
      reporter_name: string;
      target_profile_id: number;
      target_name: string;
      reason: string;
      details: string;
      status: 'OPEN' | 'REVIEWED' | 'RESOLVED';
      created_at: string;
    }>;

  res.json({
    reports: rows.map((r) => ({
      id: r.id,
      reporterId: r.reporter_id,
      reporterName: r.reporter_name || 'Member',
      targetProfileId: r.target_profile_id,
      targetName: r.target_name || 'Profile',
      reason: r.reason,
      details: r.details,
      status: r.status,
      createdAt: r.created_at,
    })),
  });
});

router.patch('/reports/:id', requireAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const status = req.body?.status;
  if (status !== 'OPEN' && status !== 'REVIEWED' && status !== 'RESOLVED') {
    return res.status(400).json({ error: 'Invalid status.' });
  }
  db.prepare('UPDATE profile_reports SET status = ? WHERE id = ?').run(status, id);
  logAdminAction(req.user!.id, 'UPDATE_REPORT', 'REPORT', id, `Marked report ${status}`);
  res.json({ ok: true });
});

// Interest Oversight
router.get('/interests', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT i.*, s.full_name as sender_name, r.full_name as receiver_name
       FROM interests i
       JOIN biodata_profiles s ON i.sender_profile_id = s.id
       JOIN biodata_profiles r ON i.receiver_profile_id = r.id
       ORDER BY i.id DESC LIMIT 100`
    )
    .all();
  res.json({ interests: rows });
});

// Support / Contact Messages
router.get('/support', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM support_messages ORDER BY id DESC').all();
  res.json({ messages: rows });
});

router.patch('/support/:id', requireAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  const status = req.body?.status || 'REPLIED';
  const adminReply = typeof req.body?.adminReply === 'string' ? req.body.adminReply.trim() : '';
  db.prepare('UPDATE support_messages SET status = ?, admin_reply = ? WHERE id = ?').run(status, adminReply, id);
  logAdminAction(req.user!.id, 'REPLY_SUPPORT', 'SUPPORT', id, `Status set to ${status}`);
  res.json({ ok: true });
});

// Success Stories CRUD
router.get('/stories', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM success_stories ORDER BY id DESC').all() as Array<{
    id: number;
    couple_names: string;
    location: string;
    wedding_date: string;
    story: string;
    quote: string;
    image_url: string;
    is_demo: number;
    published: number;
    created_at: string;
  }>;
  res.json({
    stories: rows.map((s) => ({
      id: s.id,
      coupleNames: s.couple_names,
      location: s.location,
      weddingDate: s.wedding_date,
      story: s.story,
      quote: s.quote,
      imageUrl: s.image_url,
      isDemo: s.is_demo === 1,
      published: s.published === 1,
      createdAt: s.created_at,
    })),
  });
});

router.post('/stories', requireAdmin, (req: AuthedRequest, res) => {
  const { coupleNames, location, weddingDate, story, quote, imageUrl } = req.body || {};
  if (!coupleNames || !story) {
    return res.status(400).json({ error: 'Couple names and story are required.' });
  }
  const result = db
    .prepare(
      `INSERT INTO success_stories (couple_names, location, wedding_date, story, quote, image_url, is_demo, published)
       VALUES (?, ?, ?, ?, ?, ?, 0, 1)`
    )
    .run(
      coupleNames,
      location || 'India',
      weddingDate || '2026',
      story,
      quote || '',
      imageUrl || '/src/assets/images/story_couple_udaipur_1795757538262.jpg'
    );
  logAdminAction(req.user!.id, 'CREATE_STORY', 'STORY', Number(result.lastInsertRowid), `Published ${coupleNames}`);
  res.status(201).json({ id: Number(result.lastInsertRowid) });
});

router.delete('/stories/:id', requireAdmin, (req: AuthedRequest, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM success_stories WHERE id = ?').run(id);
  logAdminAction(req.user!.id, 'DELETE_STORY', 'STORY', id, 'Removed success story');
  res.json({ ok: true });
});

// Homepage Content & Categories Management
router.get('/content', requireAdmin, (_req, res) => {
  const row = db.prepare("SELECT value_json FROM website_content WHERE key = 'homepage'").get() as
    | { value_json: string }
    | undefined;
  const content = row ? JSON.parse(row.value_json) : DEFAULT_HOMEPAGE_CONTENT;
  res.json({ content });
});

router.put('/content', requireAdmin, (req: AuthedRequest, res) => {
  const content = req.body?.content;
  if (!content || typeof content !== 'object') {
    return res.status(400).json({ error: 'Invalid website content payload.' });
  }
  db.prepare(
    `INSERT INTO website_content (key, value_json, updated_at) VALUES ('homepage', ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = datetime('now')`
  ).run(JSON.stringify(content));
  logAdminAction(req.user!.id, 'UPDATE_HOMEPAGE_CONTENT', 'CONTENT', 'homepage', 'Updated website content & categories');
  res.json({ content });
});

// Admin Broadcast Notification
router.post('/notifications/broadcast', requireAdmin, (req: AuthedRequest, res) => {
  const { title, body } = req.body || {};
  if (!title || !body) {
    return res.status(400).json({ error: 'Title and message are required.' });
  }
  const users = db.prepare("SELECT id FROM users WHERE role != 'ADMIN' AND account_status = 'ACTIVE'").all() as Array<{
    id: number;
  }>;
  const insert = db.prepare(
    `INSERT INTO notifications (user_id, title, body, type, link) VALUES (?, ?, ?, 'ANNOUNCEMENT', '/dashboard')`
  );
  const tx = db.transaction(() => {
    for (const u of users) {
      insert.run(u.id, title, body);
    }
  });
  tx();
  logAdminAction(req.user!.id, 'BROADCAST_NOTIFICATION', 'NOTIFICATION', 'ALL', title);
  res.json({ sentCount: users.length });
});

// Audit Logs
router.get('/logs', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT l.*, u.full_name as admin_name
       FROM admin_logs l
       LEFT JOIN users u ON l.admin_id = u.id
       ORDER BY l.id DESC LIMIT 100`
    )
    .all() as Array<{
      id: number;
      admin_id: number;
      admin_name: string;
      action: string;
      target_type: string;
      target_id: string;
      details: string;
      created_at: string;
    }>;

  res.json({
    logs: rows.map((l) => ({
      id: l.id,
      adminId: l.admin_id,
      adminName: l.admin_name || 'Administrator',
      action: l.action,
      targetType: l.target_type,
      targetId: l.target_id,
      details: l.details,
      createdAt: l.created_at,
    })),
  });
});

// Candidate Payments Ledger
router.get('/payments', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT p.*, COALESCE(NULLIF(bp.full_name, ''), u.full_name, 'Member') as member_name,
              COALESCE(u.email, '') as member_email
       FROM payments p
       LEFT JOIN biodata_profiles bp ON p.profile_id = bp.id
       LEFT JOIN users u ON p.user_id = u.id
       ORDER BY p.id DESC
       LIMIT 200`
    )
    .all() as Array<{
      id: number;
      user_id: number;
      profile_id: number;
      member_name: string;
      member_email: string;
      amount_inr: number;
      payment_method: 'UPI' | 'CARD' | 'NETBANKING';
      payment_ref: string;
      payer_detail: string;
      status: 'PAID';
      created_at: string;
    }>;

  const totals = db
    .prepare("SELECT COUNT(*) as cnt, COALESCE(SUM(amount_inr), 0) as total FROM payments WHERE status = 'PAID'")
    .get() as { cnt: number; total: number };

  res.json({
    payments: rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      profileId: r.profile_id,
      memberName: r.member_name,
      memberEmail: r.member_email,
      amountInr: r.amount_inr,
      paymentMethod: r.payment_method,
      paymentRef: r.payment_ref,
      payerDetail: r.payer_detail,
      status: r.status,
      createdAt: r.created_at,
    })),
    totalPayments: totals.cnt,
    totalRevenueInr: totals.total,
  });
});

// Admin Platform Settings (Homepage AI Chatbot On/Off, Falling Roses On/Off, Listing Fee)
router.get('/settings', requireAdmin, (_req, res) => {
  res.json({
    chatbotEnabled: isChatbotEnabled(),
    fallingRosesEnabled: isFallingRosesEnabled(),
    paymentConfig: getListingFeeConfig(),
  });
});

router.patch('/settings', requireAdmin, (req: AuthedRequest, res) => {
  const body = req.body || {};
  const hasChatbotUpdate = typeof body.chatbotEnabled === 'boolean';
  const hasRosesUpdate = typeof body.fallingRosesEnabled === 'boolean';
  const hasFeeUpdate = body.listingFeeInr !== undefined || typeof body.paymentInstructions === 'string';

  if (!hasChatbotUpdate && !hasRosesUpdate && !hasFeeUpdate) {
    return res
      .status(400)
      .json({ error: 'Provide chatbotEnabled, fallingRosesEnabled, or listingFeeInr setting to update.' });
  }

  let enabled = isChatbotEnabled();
  if (hasChatbotUpdate) {
    enabled = setChatbotEnabled(body.chatbotEnabled);
    logAdminAction(
      req.user!.id,
      'TOGGLE_CHATBOT',
      'SETTING',
      'chatbot_enabled',
      enabled ? 'Turned ON homepage AI chatbot' : 'Turned OFF homepage AI chatbot'
    );
  }

  let rosesEnabled = isFallingRosesEnabled();
  if (hasRosesUpdate) {
    rosesEnabled = setFallingRosesEnabled(body.fallingRosesEnabled);
    logAdminAction(
      req.user!.id,
      'TOGGLE_FALLING_ROSES',
      'SETTING',
      'falling_roses_enabled',
      rosesEnabled ? 'Turned ON homepage falling roses' : 'Turned OFF homepage falling roses'
    );
  }

  let paymentConfig = getListingFeeConfig();
  if (hasFeeUpdate) {
    const nextFee = body.listingFeeInr !== undefined ? body.listingFeeInr : paymentConfig.feeInr;
    const feeCheck = normalizeListingFee(nextFee);
    if (!feeCheck.valid) {
      return res.status(400).json({ error: feeCheck.error || 'Invalid listing fee amount.' });
    }
    const prevFee = paymentConfig.feeInr;
    paymentConfig = setListingFeeConfig(feeCheck.feeInr, body.paymentInstructions);
    const direction =
      paymentConfig.feeInr > prevFee
        ? `Increased listing fee from ₹${prevFee} to ₹${paymentConfig.feeInr}`
        : paymentConfig.feeInr < prevFee
          ? `Decreased listing fee from ₹${prevFee} to ₹${paymentConfig.feeInr}`
          : `Updated payment instructions (fee ₹${paymentConfig.feeInr})`;
    logAdminAction(req.user!.id, 'UPDATE_LISTING_FEE', 'SETTING', 'listing_fee_inr', direction);
  }

  res.json({ chatbotEnabled: enabled, fallingRosesEnabled: rosesEnabled, paymentConfig });
});

export default router;
