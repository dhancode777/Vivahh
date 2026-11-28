import express from 'express';
import { db } from '../db';
import { mapDbProfileToClient, type DbProfileRow } from '../profileMapper';
import { DEFAULT_HOMEPAGE_CONTENT } from '../seed';
import { rateLimit } from '../auth';
import { isChatbotEnabled } from './chat';
import { getListingFeeConfig } from '../services/paymentSettings';
import { isFallingRosesEnabled } from '../services/siteSettings';

const router = express.Router();

router.get('/homepage', (_req, res) => {
  const contentRow = db.prepare("SELECT value_json FROM website_content WHERE key = 'homepage'").get() as
    | { value_json: string }
    | undefined;
  const content = contentRow ? JSON.parse(contentRow.value_json) : DEFAULT_HOMEPAGE_CONTENT;

  const approvedRows = db
    .prepare(
      `SELECT bp.*, COALESCE(u.account_status, 'ACTIVE') as account_status
       FROM biodata_profiles bp
       LEFT JOIN users u ON bp.user_id = u.id
       WHERE bp.status = 'APPROVED' AND COALESCE(u.account_status, 'ACTIVE') = 'ACTIVE'
       ORDER BY bp.featured DESC, bp.created_at DESC`
    )
    .all() as DbProfileRow[];

  const allApproved = approvedRows.map((r) => mapDbProfileToClient(r));
  const featuredBrides = allApproved.filter((p) => p.gender === 'Bride').slice(0, 4);
  const featuredGrooms = allApproved.filter((p) => p.gender === 'Groom').slice(0, 4);
  const recentlyJoined = [...allApproved]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 4);

  const storyRows = db
    .prepare('SELECT * FROM success_stories WHERE published = 1 ORDER BY id DESC')
    .all() as Array<{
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

  const stories = storyRows.map((s) => ({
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
  }));

  res.json({
    content,
    featuredBrides,
    featuredGrooms,
    recentlyJoined,
    stories,
    chatbotEnabled: isChatbotEnabled(),
    fallingRosesEnabled: isFallingRosesEnabled(),
    paymentConfig: getListingFeeConfig(),
  });
});

router.get('/payment-config', (_req, res) => {
  res.json(getListingFeeConfig());
});

router.post('/contact', rateLimit(10, 60_000), (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : 'Concierge Inquiry';
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 10) {
    return res.status(400).json({ error: 'Please provide your name, a valid email, and a detailed message.' });
  }

  db.prepare(
    `INSERT INTO support_messages (name, email, subject, message) VALUES (?, ?, ?, ?)`
  ).run(name, email, subject, message);

  res.status(201).json({ message: 'Thank you. Our concierge team will respond within 24 hours.' });
});

export default router;
