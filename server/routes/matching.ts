import express from 'express';
import { db } from '../db';
import { rateLimit, requireAuth, type AuthedRequest } from '../auth';
import { mapDbProfileToClient, type DbProfileRow } from '../profileMapper';

const router = express.Router();

function getMyProfileId(userId: number): number | null {
  const row = db.prepare('SELECT id FROM biodata_profiles WHERE user_id = ?').get(userId) as
    | { id: number }
    | undefined;
  return row ? row.id : null;
}

// ---- SHORTLISTS ----
router.get('/shortlists', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare(
      `SELECT bp.* FROM shortlists s
       JOIN biodata_profiles bp ON s.profile_id = bp.id
       LEFT JOIN users u ON bp.user_id = u.id
       WHERE s.user_id = ? AND bp.status = 'APPROVED' AND COALESCE(u.account_status, 'ACTIVE') = 'ACTIVE'
       ORDER BY s.created_at DESC`
    )
    .all(req.user!.id) as DbProfileRow[];

  res.json({
    shortlistedIds: rows.map((r) => r.id),
    profiles: rows.map((r) => mapDbProfileToClient(r)),
  });
});

router.post('/shortlists/:profileId', requireAuth, (req: AuthedRequest, res) => {
  const profileId = Number(req.params.profileId);
  if (!Number.isInteger(profileId) || profileId <= 0) {
    return res.status(400).json({ error: 'Invalid profile ID.' });
  }
  const target = db.prepare("SELECT id, user_id, full_name FROM biodata_profiles WHERE id = ? AND status = 'APPROVED'").get(
    profileId
  ) as { id: number; user_id: number | null; full_name: string } | undefined;

  if (!target) {
    return res.status(404).json({ error: 'Profile not found.' });
  }

  db.prepare('INSERT OR IGNORE INTO shortlists (user_id, profile_id) VALUES (?, ?)').run(req.user!.id, profileId);
  return res.status(201).json({ ok: true, profileId });
});

router.delete('/shortlists/:profileId', requireAuth, (req: AuthedRequest, res) => {
  const profileId = Number(req.params.profileId);
  db.prepare('DELETE FROM shortlists WHERE user_id = ? AND profile_id = ?').run(req.user!.id, profileId);
  return res.json({ ok: true, profileId });
});

// ---- INTERESTS ----
router.get('/interests', requireAuth, (req: AuthedRequest, res) => {
  const myProfileId = getMyProfileId(req.user!.id);
  if (!myProfileId) {
    return res.json({ sent: [], received: [], mutual: [] });
  }

  const sentRows = db
    .prepare(
      `SELECT i.*, bp.id as p_id FROM interests i
       JOIN biodata_profiles bp ON i.receiver_profile_id = bp.id
       WHERE i.sender_profile_id = ?
       ORDER BY i.updated_at DESC`
    )
    .all(myProfileId) as Array<{
      id: number;
      sender_profile_id: number;
      receiver_profile_id: number;
      status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
      message: string;
      created_at: string;
      updated_at: string;
    }>;

  const receivedRows = db
    .prepare(
      `SELECT i.* FROM interests i
       JOIN biodata_profiles bp ON i.sender_profile_id = bp.id
       WHERE i.receiver_profile_id = ?
       ORDER BY i.updated_at DESC`
    )
    .all(myProfileId) as Array<{
      id: number;
      sender_profile_id: number;
      receiver_profile_id: number;
      status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
      message: string;
      created_at: string;
      updated_at: string;
    }>;

  const profileStmt = db.prepare('SELECT * FROM biodata_profiles WHERE id = ?');

  const sent = sentRows.map((r) => {
    const p = profileStmt.get(r.receiver_profile_id) as DbProfileRow | undefined;
    return {
      id: r.id,
      senderProfileId: r.sender_profile_id,
      receiverProfileId: r.receiver_profile_id,
      status: r.status,
      message: r.message,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      otherProfile: p ? mapDbProfileToClient(p, { isConnected: r.status === 'ACCEPTED' }) : undefined,
    };
  });

  const received = receivedRows.map((r) => {
    const p = profileStmt.get(r.sender_profile_id) as DbProfileRow | undefined;
    return {
      id: r.id,
      senderProfileId: r.sender_profile_id,
      receiverProfileId: r.receiver_profile_id,
      status: r.status,
      message: r.message,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      otherProfile: p ? mapDbProfileToClient(p, { isConnected: r.status === 'ACCEPTED' }) : undefined,
    };
  });

  const mutual = [...sent.filter((i) => i.status === 'ACCEPTED'), ...received.filter((i) => i.status === 'ACCEPTED')];
  return res.json({ sent, received, mutual });
});

router.post('/interests', requireAuth, rateLimit(20, 60_000), (req: AuthedRequest, res) => {
  const myProfileId = getMyProfileId(req.user!.id);
  if (!myProfileId) {
    return res.status(400).json({ error: 'Please create your biodata first.' });
  }

  const receiverProfileId = Number(req.body?.receiverProfileId);
  const message =
    typeof req.body?.message === 'string' && req.body.message.trim()
      ? req.body.message.trim().slice(0, 400)
      : 'Warm regards. We would be honored to connect and explore a potential match.';

  if (!Number.isInteger(receiverProfileId) || receiverProfileId <= 0) {
    return res.status(400).json({ error: 'Invalid recipient profile.' });
  }
  if (receiverProfileId === myProfileId) {
    return res.status(400).json({ error: 'You cannot send an interest to your own profile.' });
  }

  const target = db
    .prepare("SELECT id, user_id, full_name FROM biodata_profiles WHERE id = ? AND status = 'APPROVED'")
    .get(receiverProfileId) as { id: number; user_id: number | null; full_name: string } | undefined;

  if (!target) {
    return res.status(404).json({ error: 'Target profile is not available.' });
  }

  const existing = db
    .prepare('SELECT id, status FROM interests WHERE sender_profile_id = ? AND receiver_profile_id = ?')
    .get(myProfileId, receiverProfileId) as { id: number; status: string } | undefined;
  if (existing) {
    return res.status(409).json({ error: `Interest already sent (status: ${existing.status}).` });
  }

  const result = db
    .prepare(
      `INSERT INTO interests (sender_profile_id, receiver_profile_id, status, message)
       VALUES (?, ?, 'PENDING', ?)`
    )
    .run(myProfileId, receiverProfileId, message);

  if (target.user_id) {
    db.prepare(
      `INSERT INTO notifications (user_id, title, body, type, link)
       VALUES (?, 'New Interest Received', ?, 'INTEREST', '/dashboard')`
    ).run(target.user_id, `${req.user!.fullName} expressed interest in connecting with your family.`);
  }

  return res.status(201).json({ id: Number(result.lastInsertRowid), status: 'PENDING' });
});

router.patch('/interests/:id', requireAuth, (req: AuthedRequest, res) => {
  const interestId = Number(req.params.id);
  const status = req.body?.status;
  if (status !== 'ACCEPTED' && status !== 'REJECTED') {
    return res.status(400).json({ error: 'Status must be ACCEPTED or REJECTED.' });
  }

  const myProfileId = getMyProfileId(req.user!.id);
  const interest = db.prepare('SELECT * FROM interests WHERE id = ?').get(interestId) as
    | { id: number; sender_profile_id: number; receiver_profile_id: number; status: string }
    | undefined;

  if (!interest || interest.receiver_profile_id !== myProfileId) {
    return res.status(404).json({ error: 'Interest request not found.' });
  }

  db.prepare("UPDATE interests SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, interestId);

  const senderProfile = db
    .prepare('SELECT user_id, full_name FROM biodata_profiles WHERE id = ?')
    .get(interest.sender_profile_id) as { user_id: number | null; full_name: string } | undefined;

  if (senderProfile?.user_id) {
    db.prepare(
      `INSERT INTO notifications (user_id, title, body, type, link)
       VALUES (?, ?, ?, 'INTEREST', '/dashboard')`
    ).run(
      senderProfile.user_id,
      status === 'ACCEPTED' ? 'Interest Accepted' : 'Interest Declined',
      status === 'ACCEPTED'
        ? `${req.user!.fullName} accepted your interest request. You may now exchange messages.`
        : `${req.user!.fullName} politely declined the interest request.`
    );

    if (status === 'ACCEPTED') {
      const a = Math.min(req.user!.id, senderProfile.user_id);
      const b = Math.max(req.user!.id, senderProfile.user_id);
      db.prepare('INSERT OR IGNORE INTO conversations (user_a_id, user_b_id) VALUES (?, ?)').run(a, b);
    }
  }

  return res.json({ id: interestId, status });
});

// ---- MESSAGES ----
router.get('/messages/conversations', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const rows = db
    .prepare(
      `SELECT * FROM conversations WHERE user_a_id = ? OR user_b_id = ? ORDER BY updated_at DESC`
    )
    .all(uid, uid) as Array<{ id: number; user_a_id: number; user_b_id: number; updated_at: string }>;

  const summaries = rows.map((c) => {
    const otherUserId = c.user_a_id === uid ? c.user_b_id : c.user_a_id;
    const otherProfile = db
      .prepare('SELECT id, full_name, primary_photo, occupation FROM biodata_profiles WHERE user_id = ?')
      .get(otherUserId) as
      | { id: number; full_name: string; primary_photo: string; occupation: string }
      | undefined;
    const otherUser = db
      .prepare('SELECT full_name FROM users WHERE id = ?')
      .get(otherUserId) as { full_name: string } | undefined;
    const lastMsg = db
      .prepare('SELECT body, created_at FROM messages WHERE conversation_id = ? ORDER BY id DESC LIMIT 1')
      .get(c.id) as { body: string; created_at: string } | undefined;
    const unread = db
      .prepare('SELECT COUNT(*) as cnt FROM messages WHERE conversation_id = ? AND receiver_user_id = ? AND is_read = 0')
      .get(c.id, uid) as { cnt: number };

    return {
      id: c.id,
      otherUserId,
      otherProfileId: otherProfile?.id ?? null,
      otherName: otherProfile?.full_name || otherUser?.full_name || 'Member',
      otherPhoto: otherProfile?.primary_photo || '',
      otherOccupation: otherProfile?.occupation || 'Member',
      lastMessage: lastMsg?.body || 'Connection established. Say hello politely.',
      lastMessageAt: lastMsg?.created_at || c.updated_at,
      unreadCount: unread.cnt,
    };
  });

  res.json({ conversations: summaries });
});

router.get('/messages/conversations/:id', requireAuth, (req: AuthedRequest, res) => {
  const convId = Number(req.params.id);
  const uid = req.user!.id;
  const conv = db
    .prepare('SELECT * FROM conversations WHERE id = ? AND (user_a_id = ? OR user_b_id = ?)')
    .get(convId, uid, uid);
  if (!conv) {
    return res.status(404).json({ error: 'Conversation not found.' });
  }

  db.prepare('UPDATE messages SET is_read = 1 WHERE conversation_id = ? AND receiver_user_id = ?').run(convId, uid);
  const messages = db
    .prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY id ASC')
    .all(convId) as Array<{
      id: number;
      conversation_id: number;
      sender_user_id: number;
      receiver_user_id: number;
      body: string;
      is_read: number;
      created_at: string;
    }>;

  res.json({
    messages: messages.map((m) => ({
      id: m.id,
      conversationId: m.conversation_id,
      senderUserId: m.sender_user_id,
      receiverUserId: m.receiver_user_id,
      body: m.body,
      isRead: m.is_read === 1,
      createdAt: m.created_at,
    })),
  });
});

router.post('/messages/send', requireAuth, rateLimit(30, 60_000), (req: AuthedRequest, res) => {
  const uid = req.user!.id;
  const receiverUserId = Number(req.body?.receiverUserId);
  const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';

  if (!Number.isInteger(receiverUserId) || receiverUserId <= 0 || receiverUserId === uid) {
    return res.status(400).json({ error: 'Invalid recipient.' });
  }
  if (!body || body.length > 1000) {
    return res.status(400).json({ error: 'Message must be between 1 and 1000 characters.' });
  }

  const a = Math.min(uid, receiverUserId);
  const b = Math.max(uid, receiverUserId);
  db.prepare('INSERT OR IGNORE INTO conversations (user_a_id, user_b_id) VALUES (?, ?)').run(a, b);
  const conv = db
    .prepare('SELECT id FROM conversations WHERE user_a_id = ? AND user_b_id = ?')
    .get(a, b) as { id: number };

  const result = db
    .prepare(
      `INSERT INTO messages (conversation_id, sender_user_id, receiver_user_id, body)
       VALUES (?, ?, ?, ?)`
    )
    .run(conv.id, uid, receiverUserId, body);

  db.prepare("UPDATE conversations SET updated_at = datetime('now') WHERE id = ?").run(conv.id);
  db.prepare(
    `INSERT INTO notifications (user_id, title, body, type, link)
     VALUES (?, 'New Message', ?, 'MESSAGE', '/dashboard')`
  ).run(receiverUserId, `${req.user!.fullName} sent you a message.`);

  res.status(201).json({
    message: {
      id: Number(result.lastInsertRowid),
      conversationId: conv.id,
      senderUserId: uid,
      receiverUserId,
      body,
      isRead: false,
      createdAt: new Date().toISOString(),
    },
  });
});

// ---- NOTIFICATIONS ----
router.get('/notifications', requireAuth, (req: AuthedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 30')
    .all(req.user!.id) as Array<{
      id: number;
      user_id: number;
      title: string;
      body: string;
      type: string;
      is_read: number;
      link: string | null;
      created_at: string;
    }>;

  res.json({
    notifications: rows.map((n) => ({
      id: n.id,
      userId: n.user_id,
      title: n.title,
      body: n.body,
      type: n.type,
      isRead: n.is_read === 1,
      link: n.link,
      createdAt: n.created_at,
    })),
  });
});

router.patch('/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
  res.json({ ok: true });
});

// ---- REPORT PROFILE ----
router.post('/reports', requireAuth, rateLimit(10, 60_000), (req: AuthedRequest, res) => {
  const targetProfileId = Number(req.body?.targetProfileId);
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
  const details = typeof req.body?.details === 'string' ? req.body.details.trim() : '';

  if (!Number.isInteger(targetProfileId) || targetProfileId <= 0 || !reason) {
    return res.status(400).json({ error: 'Profile ID and reason are required.' });
  }

  db.prepare(
    `INSERT INTO profile_reports (reporter_id, target_profile_id, reason, details)
     VALUES (?, ?, ?, ?)`
  ).run(req.user!.id, targetProfileId, reason, details);

  res.status(201).json({ message: 'Report submitted for concierge review.' });
});

export default router;
