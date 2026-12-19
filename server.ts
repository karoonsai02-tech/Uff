import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  canViewUserContent,
  extractHashtags,
  getDb,
  getUserPreferences,
  hashPassword,
  hashToken,
  isBlockedBetween,
  isFollowingAccepted,
  sanitizeUser,
  saveDb,
  UPLOADS_DIR,
  verifyPassword,
  type PostRecord,
  type UserRecord,
} from './server/store.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname);

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB preview limit

function detectMediaType(buf: Buffer): { mimeType: string; mediaType: 'IMAGE' | 'VIDEO'; ext: string } | null {
  if (buf.length < 12) return null;
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mimeType: 'image/jpeg', mediaType: 'IMAGE', ext: 'jpg' };
  }
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { mimeType: 'image/png', mediaType: 'IMAGE', ext: 'png' };
  }
  // GIF
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
    return { mimeType: 'image/gif', mediaType: 'IMAGE', ext: 'gif' };
  }
  // WEBP
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { mimeType: 'image/webp', mediaType: 'IMAGE', ext: 'webp' };
  }
  // MP4 / MOV (ftyp box)
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    return { mimeType: 'video/mp4', mediaType: 'VIDEO', ext: 'mp4' };
  }
  // WEBM
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return { mimeType: 'video/webm', mediaType: 'VIDEO', ext: 'webm' };
  }
  return null;
}

function getSafeWebsiteUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function getAuthUser(req: express.Request): UserRecord | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const rawToken = header.slice(7).trim();
  if (!rawToken || rawToken.length < 20) return null;

  const db = getDb();
  const tokenHash = hashToken(rawToken);
  const session = db.sessions.find(
    (s) => s.tokenHash === tokenHash && !s.revokedAt && new Date(s.expiresAt).getTime() > Date.now(),
  );
  if (!session) return null;
  const user = db.users.find((u) => u.id === session.userId && u.status === 'ACTIVE');
  return user ?? null;
}

function requireAuth(req: express.Request, res: express.Response): UserRecord | null {
  const user = getAuthUser(req);
  if (!user) {
    res.status(401).json({ statusCode: 401, error: 'Unauthorized', message: 'Please sign in to continue.' });
    return null;
  }
  return user;
}

function requireModerator(req: express.Request, res: express.Response): UserRecord | null {
  const user = requireAuth(req, res);
  if (!user) return null;
  if (user.role !== 'MODERATOR' && user.role !== 'ADMIN') {
    res.status(403).json({ statusCode: 403, error: 'Forbidden', message: 'Moderator or admin role required.' });
    return null;
  }
  return user;
}

function createSession(userId: string, deviceLabel = 'Web Browser'): string {
  const db = getDb();
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const now = new Date();
  const expires = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 30);
  db.sessions.push({
    id: crypto.randomUUID(),
    userId,
    tokenHash: hashToken(rawToken),
    deviceLabel: deviceLabel.slice(0, 80),
    expiresAt: expires.toISOString(),
    revokedAt: null,
    createdAt: now.toISOString(),
  });
  saveDb(db);
  return rawToken;
}

function serializePost(post: PostRecord, viewerId: string | null) {
  const db = getDb();
  const author = db.users.find((u) => u.id === post.authorId);
  if (!author) return null;
  const likeCount = db.likes.filter((l) => l.postId === post.id).length;
  const comments = db.comments.filter((c) => c.postId === post.id && c.status === 'VISIBLE');
  const isLiked = viewerId ? db.likes.some((l) => l.postId === post.id && l.userId === viewerId) : false;
  const isBookmarked = viewerId ? db.bookmarks.some((b) => b.postId === post.id && b.userId === viewerId) : false;

  return {
    id: post.id,
    caption: post.caption,
    mediaUrl: post.mediaId ? `/api/v1/media/${post.mediaId}` : null,
    mediaType: post.mediaType,
    accentCard: post.accentCard ?? null,
    visibility: post.visibility,
    hashtags: post.hashtags,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
    author: sanitizeUser(db, author, viewerId),
    likeCount,
    commentCount: comments.length,
    isLiked,
    isBookmarked,
  };
}

function createNotification(
  recipientId: string,
  actorId: string,
  type: 'FOLLOW' | 'FOLLOW_REQUEST' | 'FOLLOW_ACCEPTED' | 'LIKE' | 'COMMENT' | 'MODERATION_NOTICE',
  objectType: string,
  objectId: string,
) {
  if (recipientId === actorId && type !== 'MODERATION_NOTICE') return;
  const db = getDb();
  const prefs = getUserPreferences(db, recipientId);
  if (type === 'LIKE' && !prefs.likes) return;
  if (type === 'COMMENT' && !prefs.comments) return;
  if ((type === 'FOLLOW' || type === 'FOLLOW_REQUEST' || type === 'FOLLOW_ACCEPTED') && !prefs.follows) return;

  // Deduplicate rapid repeated likes/follows
  if (type === 'LIKE' || type === 'FOLLOW') {
    const existing = db.notifications.find(
      (n) => n.recipientId === recipientId && n.actorId === actorId && n.type === type && n.objectId === objectId,
    );
    if (existing) return;
  }

  db.notifications.push({
    id: crypto.randomUUID(),
    recipientId,
    actorId: type === 'MODERATION_NOTICE' ? null : actorId,
    type,
    objectType,
    objectId,
    readAt: null,
    createdAt: new Date().toISOString(),
  });
}

async function startServer(): Promise<void> {
  getDb(); // Initialize persistent store

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '15mb' }));

  app.use((req, res, next) => {
    const incoming = req.headers['x-request-id'];
    const reqId = typeof incoming === 'string' && incoming.length > 0 && incoming.length <= 128 ? incoming : crypto.randomUUID();
    res.setHeader('X-Request-Id', reqId);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // ── Health & Admin Bootstrap Status ─────────────────────────────────
  app.get('/api/v1/health', (_req, res) => {
    const db = getDb();
    res.json({
      status: 'ok',
      service: 'aevora-social-api',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      counts: {
        users: db.users.filter((u) => u.status === 'ACTIVE').length,
        posts: db.posts.filter((p) => p.status === 'PUBLISHED' && !p.deletedAt).length,
      },
    });
  });

  // ── Authentication ──────────────────────────────────────────────────
  app.post('/api/v1/auth/register', (req, res) => {
    const email = String(req.body?.email ?? '').trim();
    const username = String(req.body?.username ?? '').trim().replace(/^@/, '');
    const displayName = String(req.body?.displayName ?? '').trim();
    const password = String(req.body?.password ?? '');

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ message: 'Please enter a valid email address.' });
      return;
    }
    if (!/^[a-zA-Z0-9._]{3,28}$/.test(username)) {
      res.status(400).json({ message: 'Username must be 3–28 characters (letters, numbers, dot, underscore).' });
      return;
    }
    if (displayName.length < 2 || displayName.length > 60) {
      res.status(400).json({ message: 'Display name must be between 2 and 60 characters.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ message: 'Password must be at least 8 characters.' });
      return;
    }

    const db = getDb();
    const normalizedEmail = email.toLowerCase();
    const normalizedUsername = username.toLowerCase();

    if (db.users.some((u) => u.normalizedEmail === normalizedEmail)) {
      res.status(409).json({ message: 'An account with that email already exists.' });
      return;
    }
    if (db.users.some((u) => u.normalizedUsername === normalizedUsername)) {
      res.status(409).json({ message: 'That username is already taken.' });
      return;
    }

    const configuredAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const role = configuredAdminEmail && configuredAdminEmail === normalizedEmail ? 'ADMIN' : 'USER';
    const now = new Date().toISOString();
    const newUser: UserRecord = {
      id: crypto.randomUUID(),
      email,
      normalizedEmail,
      username,
      normalizedUsername,
      passwordHash: hashPassword(password),
      displayName,
      bio: '',
      website: '',
      avatarMediaId: null,
      accountVisibility: 'PUBLIC',
      role,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    };
    db.users.push(newUser);
    saveDb(db);

    const token = createSession(newUser.id, String(req.headers['user-agent'] ?? 'Web Browser'));
    res.status(201).json({
      token,
      user: sanitizeUser(db, newUser, newUser.id),
      preferences: getUserPreferences(db, newUser.id),
    });
  });

  app.post('/api/v1/auth/login', (req, res) => {
    const identifier = String(req.body?.identifier ?? req.body?.email ?? '').trim().toLowerCase().replace(/^@/, '');
    const password = String(req.body?.password ?? '');

    if (!identifier || !password) {
      res.status(400).json({ message: 'Enter your email/username and password.' });
      return;
    }

    const db = getDb();
    const user = db.users.find(
      (u) => u.normalizedEmail === identifier || u.normalizedUsername === identifier,
    );
    if (!user || user.passwordHash === '!SYSTEM_LOCKED!' || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ message: 'Invalid email, username, or password.' });
      return;
    }
    if (user.status === 'SUSPENDED') {
      res.status(403).json({ message: 'This account is currently suspended.' });
      return;
    }
    if (user.status === 'DELETED') {
      res.status(404).json({ message: 'Account not found.' });
      return;
    }

    const configuredAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    if (configuredAdminEmail && configuredAdminEmail === user.normalizedEmail && user.role !== 'ADMIN') {
      user.role = 'ADMIN';
      saveDb(db);
    }

    const token = createSession(user.id, String(req.headers['user-agent'] ?? 'Web Browser'));
    res.json({
      token,
      user: sanitizeUser(db, user, user.id),
      preferences: getUserPreferences(db, user.id),
    });
  });

  app.post('/api/v1/auth/logout', (req, res) => {
    const header = req.headers.authorization;
    if (header && header.startsWith('Bearer ')) {
      const db = getDb();
      const tokenHash = hashToken(header.slice(7).trim());
      const session = db.sessions.find((s) => s.tokenHash === tokenHash && !s.revokedAt);
      if (session) {
        session.revokedAt = new Date().toISOString();
        saveDb(db);
      }
    }
    res.json({ ok: true });
  });

  app.get('/api/v1/auth/me', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const db = getDb();
    res.json({
      user: sanitizeUser(db, user, user.id),
      preferences: getUserPreferences(db, user.id),
    });
  });

  // ── Media Upload & Safe Binary Delivery ─────────────────────────────
  app.post('/api/v1/media/upload', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const dataUrl = String(req.body?.dataUrl ?? '');
    const match = /^data:([a-zA-Z0-9/+.-]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ message: 'Invalid media payload.' });
      return;
    }

    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
      res.status(400).json({ message: 'Media file must be between 1 byte and 10 MB.' });
      return;
    }

    const detected = detectMediaType(buffer);
    if (!detected) {
      res.status(400).json({ message: 'Unsupported file format. Upload JPEG, PNG, WebP, GIF, MP4, or WebM.' });
      return;
    }

    const id = crypto.randomUUID();
    const filename = `${id}.${detected.ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ message: 'Invalid storage path.' });
      return;
    }
    fs.writeFileSync(targetPath, buffer);

    const db = getDb();
    const record = {
      id,
      ownerId: user.id,
      filename,
      mimeType: detected.mimeType,
      mediaType: detected.mediaType,
      sizeBytes: buffer.length,
      checksum: crypto.createHash('sha256').update(buffer).digest('hex'),
      createdAt: new Date().toISOString(),
    };
    db.media.push(record);
    saveDb(db);

    res.status(201).json({
      mediaId: record.id,
      url: `/api/v1/media/${record.id}`,
      mediaType: record.mediaType,
      mimeType: record.mimeType,
      sizeBytes: record.sizeBytes,
    });
  });

  app.get('/api/v1/media/:id', (req, res) => {
    const mediaId = String(req.params.id ?? '');
    if (!/^[a-f0-9-]{36}$/i.test(mediaId)) {
      res.status(404).end();
      return;
    }
    const db = getDb();
    const record = db.media.find((m) => m.id === mediaId);
    if (!record) {
      res.status(404).end();
      return;
    }
    const filePath = path.resolve(UPLOADS_DIR, record.filename);
    if (!filePath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(filePath)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', record.mimeType);
    res.setHeader('Cache-Control', 'private, max-age=86400');
    res.sendFile(filePath);
  });

  // ── Profiles & Follows ──────────────────────────────────────────────
  app.get('/api/v1/profiles/:username', (req, res) => {
    const viewer = getAuthUser(req);
    const db = getDb();
    const normalized = String(req.params.username ?? '').toLowerCase().replace(/^@/, '');
    const target = db.users.find((u) => u.normalizedUsername === normalized && u.status !== 'DELETED');
    if (!target) {
      res.status(404).json({ message: 'Profile not found.' });
      return;
    }
    if (viewer && isBlockedBetween(db, viewer.id, target.id)) {
      res.status(403).json({ message: 'You cannot view this profile.' });
      return;
    }

    const canSeePosts = canViewUserContent(db, viewer?.id ?? null, target);
    const posts = canSeePosts
      ? db.posts
          .filter((p) => p.authorId === target.id && p.status === 'PUBLISHED' && !p.deletedAt)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map((p) => serializePost(p, viewer?.id ?? null))
          .filter(Boolean)
      : [];

    const savedPosts =
      viewer && viewer.id === target.id
        ? db.bookmarks
            .filter((b) => b.userId === viewer.id)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .map((b) => {
              const p = db.posts.find((x) => x.id === b.postId && x.status === 'PUBLISHED' && !x.deletedAt);
              return p ? serializePost(p, viewer.id) : null;
            })
            .filter(Boolean)
        : [];

    res.json({
      profile: sanitizeUser(db, target, viewer?.id ?? null),
      canSeePosts,
      posts,
      savedPosts,
    });
  });

  app.patch('/api/v1/profiles/me', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const db = getDb();
    const record = db.users.find((u) => u.id === user.id);
    if (!record) return;

    if (typeof req.body?.displayName === 'string') {
      const name = req.body.displayName.trim();
      if (name.length >= 2 && name.length <= 60) record.displayName = name;
    }
    if (typeof req.body?.bio === 'string') {
      record.bio = req.body.bio.trim().slice(0, 300);
    }
    if (typeof req.body?.website === 'string') {
      record.website = getSafeWebsiteUrl(req.body.website);
    }
    if (req.body?.accountVisibility === 'PUBLIC' || req.body?.accountVisibility === 'PRIVATE') {
      record.accountVisibility = req.body.accountVisibility;
    }
    if (typeof req.body?.avatarMediaId === 'string' && req.body.avatarMediaId) {
      const media = db.media.find((m) => m.id === req.body.avatarMediaId && m.ownerId === user.id && m.mediaType === 'IMAGE');
      if (media) record.avatarMediaId = media.id;
    }
    record.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ user: sanitizeUser(db, record, record.id) });
  });

  app.post('/api/v1/users/:id/follow', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const targetId = String(req.params.id ?? '');
    if (targetId === user.id) {
      res.status(400).json({ message: 'You cannot follow yourself.' });
      return;
    }
    const db = getDb();
    const target = db.users.find((u) => u.id === targetId && u.status === 'ACTIVE');
    if (!target) {
      res.status(404).json({ message: 'User not found.' });
      return;
    }
    if (isBlockedBetween(db, user.id, target.id)) {
      res.status(403).json({ message: 'Cannot follow a blocked user.' });
      return;
    }

    const idx = db.follows.findIndex((f) => f.followerId === user.id && f.followedId === target.id);
    if (idx >= 0) {
      db.follows.splice(idx, 1);
      saveDb(db);
      res.json({ status: 'NONE', target: sanitizeUser(db, target, user.id) });
      return;
    }

    const status = target.accountVisibility === 'PRIVATE' ? 'PENDING' : 'ACCEPTED';
    db.follows.push({
      followerId: user.id,
      followedId: target.id,
      status,
      createdAt: new Date().toISOString(),
    });
    createNotification(
      target.id,
      user.id,
      status === 'PENDING' ? 'FOLLOW_REQUEST' : 'FOLLOW',
      'user',
      user.id,
    );
    saveDb(db);
    res.json({ status, target: sanitizeUser(db, target, user.id) });
  });

  app.post('/api/v1/follows/requests/:followerId/respond', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const followerId = String(req.params.followerId ?? '');
    const decision = req.body?.decision === 'approve' ? 'approve' : 'reject';
    const db = getDb();
    const idx = db.follows.findIndex(
      (f) => f.followerId === followerId && f.followedId === user.id && f.status === 'PENDING',
    );
    if (idx < 0) {
      res.status(404).json({ message: 'Follow request not found.' });
      return;
    }
    if (decision === 'approve') {
      db.follows[idx].status = 'ACCEPTED';
      createNotification(followerId, user.id, 'FOLLOW_ACCEPTED', 'user', user.id);
    } else {
      db.follows.splice(idx, 1);
    }
    saveDb(db);
    res.json({ ok: true, decision });
  });

  // ── Posts, Likes, Comments & Bookmarks ──────────────────────────────
  app.get('/api/v1/feed', (req, res) => {
    const viewer = getAuthUser(req);
    const mode = req.query.mode === 'following' ? 'following' : 'all';
    const db = getDb();

    const visible = db.posts
      .filter((post) => {
        if (post.status !== 'PUBLISHED' || post.deletedAt) return false;
        const author = db.users.find((u) => u.id === post.authorId);
        if (!author || author.status !== 'ACTIVE') return false;
        if (viewer) {
          if (isBlockedBetween(db, viewer.id, author.id)) return false;
          if (db.mutes.some((m) => m.muterId === viewer.id && m.mutedId === author.id)) return false;
          if (mode === 'following') {
            if (author.id !== viewer.id && !isFollowingAccepted(db, viewer.id, author.id)) return false;
          }
          if (post.visibility === 'FOLLOWERS_ONLY' && author.id !== viewer.id && !isFollowingAccepted(db, viewer.id, author.id)) {
            return false;
          }
        } else if (post.visibility !== 'PUBLIC' || author.accountVisibility !== 'PUBLIC') {
          return false;
        }
        return canViewUserContent(db, viewer?.id ?? null, author);
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const limit = Math.min(Math.max(Number(req.query.limit ?? 20), 1), 50);
    const items = visible.slice(0, limit).map((p) => serializePost(p, viewer?.id ?? null)).filter(Boolean);
    res.json({ items, mode, total: visible.length });
  });

  app.post('/api/v1/posts', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const caption = String(req.body?.caption ?? '').trim();
    const mediaId = typeof req.body?.mediaId === 'string' && req.body.mediaId ? req.body.mediaId : null;
    const visibility = req.body?.visibility === 'FOLLOWERS_ONLY' ? 'FOLLOWERS_ONLY' : 'PUBLIC';

    if (!caption && !mediaId) {
      res.status(400).json({ message: 'Write a caption or attach a photo/video.' });
      return;
    }
    if (caption.length > 2200) {
      res.status(400).json({ message: 'Caption cannot exceed 2,200 characters.' });
      return;
    }

    const db = getDb();
    let mediaType: 'IMAGE' | 'VIDEO' | null = null;
    if (mediaId) {
      const media = db.media.find((m) => m.id === mediaId && m.ownerId === user.id);
      if (!media) {
        res.status(400).json({ message: 'Uploaded media not found.' });
        return;
      }
      mediaType = media.mediaType;
    }

    const now = new Date().toISOString();
    const post: PostRecord = {
      id: crypto.randomUUID(),
      authorId: user.id,
      caption,
      mediaId,
      mediaType,
      visibility,
      hashtags: extractHashtags(caption),
      status: 'PUBLISHED',
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    db.posts.push(post);
    saveDb(db);
    res.status(201).json({ post: serializePost(post, user.id) });
  });

  app.patch('/api/v1/posts/:id', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const db = getDb();
    const post = db.posts.find((p) => p.id === req.params.id && !p.deletedAt);
    if (!post) {
      res.status(404).json({ message: 'Post not found.' });
      return;
    }
    if (post.authorId !== user.id) {
      res.status(403).json({ message: 'You can only edit your own posts.' });
      return;
    }
    const caption = String(req.body?.caption ?? '').trim();
    if (caption.length > 2200) {
      res.status(400).json({ message: 'Caption too long.' });
      return;
    }
    post.caption = caption;
    post.hashtags = extractHashtags(caption);
    post.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ post: serializePost(post, user.id) });
  });

  app.delete('/api/v1/posts/:id', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const db = getDb();
    const post = db.posts.find((p) => p.id === req.params.id && !p.deletedAt);
    if (!post) {
      res.status(404).json({ message: 'Post not found.' });
      return;
    }
    if (post.authorId !== user.id && user.role !== 'MODERATOR' && user.role !== 'ADMIN') {
      res.status(403).json({ message: 'Not authorized to delete this post.' });
      return;
    }
    post.deletedAt = new Date().toISOString();
    saveDb(db);
    res.json({ ok: true });
  });

  app.post('/api/v1/posts/:id/like', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const db = getDb();
    const post = db.posts.find((p) => p.id === req.params.id && p.status === 'PUBLISHED' && !p.deletedAt);
    if (!post) {
      res.status(404).json({ message: 'Post not found.' });
      return;
    }
    if (isBlockedBetween(db, user.id, post.authorId)) {
      res.status(403).json({ message: 'Cannot interact with this post.' });
      return;
    }
    const idx = db.likes.findIndex((l) => l.postId === post.id && l.userId === user.id);
    if (idx >= 0) {
      db.likes.splice(idx, 1);
      saveDb(db);
      res.json({ isLiked: false, likeCount: db.likes.filter((l) => l.postId === post.id).length });
      return;
    }
    db.likes.push({ userId: user.id, postId: post.id, createdAt: new Date().toISOString() });
    createNotification(post.authorId, user.id, 'LIKE', 'post', post.id);
    saveDb(db);
    res.json({ isLiked: true, likeCount: db.likes.filter((l) => l.postId === post.id).length });
  });

  app.post('/api/v1/posts/:id/bookmark', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const db = getDb();
    const post = db.posts.find((p) => p.id === req.params.id && p.status === 'PUBLISHED' && !p.deletedAt);
    if (!post) {
      res.status(404).json({ message: 'Post not found.' });
      return;
    }
    const idx = db.bookmarks.findIndex((b) => b.postId === post.id && b.userId === user.id);
    if (idx >= 0) {
      db.bookmarks.splice(idx, 1);
      saveDb(db);
      res.json({ isBookmarked: false });
      return;
    }
    db.bookmarks.push({ userId: user.id, postId: post.id, createdAt: new Date().toISOString() });
    saveDb(db);
    res.json({ isBookmarked: true });
  });

  app.get('/api/v1/posts/:id/comments', (req, res) => {
    const viewer = getAuthUser(req);
    const db = getDb();
    const post = db.posts.find((p) => p.id === req.params.id && p.status === 'PUBLISHED' && !p.deletedAt);
    if (!post) {
      res.status(404).json({ message: 'Post not found.' });
      return;
    }
    const comments = db.comments
      .filter((c) => c.postId === post.id && c.status === 'VISIBLE')
      .filter((c) => !viewer || !isBlockedBetween(db, viewer.id, c.authorId))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((c) => {
        const author = db.users.find((u) => u.id === c.authorId);
        return {
          id: c.id,
          postId: c.postId,
          body: c.body,
          createdAt: c.createdAt,
          author: author ? sanitizeUser(db, author, viewer?.id ?? null) : null,
          canDelete: Boolean(
            viewer && (viewer.id === c.authorId || viewer.id === post.authorId || viewer.role === 'MODERATOR' || viewer.role === 'ADMIN'),
          ),
        };
      });
    res.json({ comments });
  });

  app.post('/api/v1/posts/:id/comments', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const body = String(req.body?.body ?? '').trim();
    if (!body || body.length > 1000) {
      res.status(400).json({ message: 'Comment must be between 1 and 1,000 characters.' });
      return;
    }
    const db = getDb();
    const post = db.posts.find((p) => p.id === req.params.id && p.status === 'PUBLISHED' && !p.deletedAt);
    if (!post) {
      res.status(404).json({ message: 'Post not found.' });
      return;
    }
    if (isBlockedBetween(db, user.id, post.authorId)) {
      res.status(403).json({ message: 'Cannot comment on this post.' });
      return;
    }
    const comment = {
      id: crypto.randomUUID(),
      postId: post.id,
      authorId: user.id,
      body,
      status: 'VISIBLE' as const,
      createdAt: new Date().toISOString(),
    };
    db.comments.push(comment);
    createNotification(post.authorId, user.id, 'COMMENT', 'post', post.id);
    saveDb(db);
    res.status(201).json({
      comment: {
        id: comment.id,
        postId: comment.postId,
        body: comment.body,
        createdAt: comment.createdAt,
        author: sanitizeUser(db, user, user.id),
        canDelete: true,
      },
    });
  });

  app.delete('/api/v1/comments/:id', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const db = getDb();
    const comment = db.comments.find((c) => c.id === req.params.id && c.status === 'VISIBLE');
    if (!comment) {
      res.status(404).json({ message: 'Comment not found.' });
      return;
    }
    const post = db.posts.find((p) => p.id === comment.postId);
    const allowed =
      comment.authorId === user.id ||
      post?.authorId === user.id ||
      user.role === 'MODERATOR' ||
      user.role === 'ADMIN';
    if (!allowed) {
      res.status(403).json({ message: 'Not authorized to delete this comment.' });
      return;
    }
    comment.status = 'DELETED';
    saveDb(db);
    res.json({ ok: true });
  });

  // ── 24-Hour Stories / Moments ───────────────────────────────────────
  app.get('/api/v1/stories', (req, res) => {
    const viewer = getAuthUser(req);
    const db = getDb();
    const now = Date.now();
    const active = db.stories
      .filter((s) => new Date(s.expiresAt).getTime() > now)
      .filter((s) => {
        const author = db.users.find((u) => u.id === s.authorId);
        if (!author) return false;
        return canViewUserContent(db, viewer?.id ?? null, author);
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((s) => {
        const author = db.users.find((u) => u.id === s.authorId)!;
        return {
          id: s.id,
          caption: s.caption,
          mediaUrl: s.mediaId ? `/api/v1/media/${s.mediaId}` : null,
          mediaType: s.mediaType,
          tone: s.tone,
          viewerCount: s.viewerIds.length,
          hasViewed: viewer ? s.viewerIds.includes(viewer.id) : false,
          createdAt: s.createdAt,
          expiresAt: s.expiresAt,
          author: sanitizeUser(db, author, viewer?.id ?? null),
        };
      });
    res.json({ stories: active });
  });

  app.post('/api/v1/stories', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const caption = String(req.body?.caption ?? '').trim().slice(0, 280);
    const mediaId = typeof req.body?.mediaId === 'string' && req.body.mediaId ? req.body.mediaId : null;
    const tone =
      req.body?.tone === 'ivory' || req.body?.tone === 'champagne' ? req.body.tone : 'obsidian';

    if (!caption && !mediaId) {
      res.status(400).json({ message: 'Add a short note or photo for your moment.' });
      return;
    }

    const db = getDb();
    let mediaType: 'IMAGE' | 'VIDEO' | null = null;
    if (mediaId) {
      const m = db.media.find((x) => x.id === mediaId && x.ownerId === user.id);
      if (!m) {
        res.status(400).json({ message: 'Uploaded media not found.' });
        return;
      }
      mediaType = m.mediaType;
    }

    const now = Date.now();
    const story = {
      id: crypto.randomUUID(),
      authorId: user.id,
      caption,
      mediaId,
      mediaType,
      tone: tone as 'obsidian' | 'ivory' | 'champagne',
      viewerIds: [user.id],
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + 1000 * 60 * 60 * 24).toISOString(),
    };
    db.stories.push(story);
    saveDb(db);
    res.status(201).json({ storyId: story.id });
  });

  app.post('/api/v1/stories/:id/view', (req, res) => {
    const user = getAuthUser(req);
    if (!user) {
      res.json({ ok: true });
      return;
    }
    const db = getDb();
    const story = db.stories.find((s) => s.id === req.params.id);
    if (story && !story.viewerIds.includes(user.id)) {
      story.viewerIds.push(user.id);
      saveDb(db);
    }
    res.json({ ok: true });
  });

  // ── Discover & Search ───────────────────────────────────────────────
  app.get('/api/v1/discover', (req, res) => {
    const viewer = getAuthUser(req);
    const q = String(req.query.q ?? '').trim().toLowerCase().replace(/^[@#]/, '');
    const tag = String(req.query.tag ?? '').trim().toLowerCase().replace(/^#/, '');
    const db = getDb();

    const accounts = db.users
      .filter((u) => u.status === 'ACTIVE')
      .filter((u) => !viewer || !isBlockedBetween(db, viewer.id, u.id))
      .filter((u) =>
        q
          ? u.normalizedUsername.includes(q) || u.displayName.toLowerCase().includes(q) || u.bio.toLowerCase().includes(q)
          : true,
      )
      .slice(0, 20)
      .map((u) => sanitizeUser(db, u, viewer?.id ?? null));

    const visiblePosts = db.posts
      .filter((p) => p.status === 'PUBLISHED' && !p.deletedAt)
      .filter((p) => {
        const author = db.users.find((u) => u.id === p.authorId);
        if (!author || !canViewUserContent(db, viewer?.id ?? null, author)) return false;
        if (p.visibility !== 'PUBLIC' && author.id !== viewer?.id) return false;
        return true;
      });

    const tagCounts = new Map<string, number>();
    for (const p of visiblePosts) {
      for (const t of p.hashtags) {
        tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
      }
    }
    const hashtags = Array.from(tagCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([name, count]) => ({ name, count }));

    const posts = visiblePosts
      .filter((p) => (tag ? p.hashtags.includes(tag) : true))
      .filter((p) => (q ? p.caption.toLowerCase().includes(q) || p.hashtags.some((h) => h.includes(q)) : true))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 30)
      .map((p) => serializePost(p, viewer?.id ?? null))
      .filter(Boolean);

    res.json({ accounts, posts, hashtags });
  });

  // ── Notifications & Preferences ─────────────────────────────────────
  app.get('/api/v1/notifications', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const db = getDb();

    const followRequests = db.follows
      .filter((f) => f.followedId === user.id && f.status === 'PENDING')
      .map((f) => {
        const actor = db.users.find((u) => u.id === f.followerId);
        return actor ? { createdAt: f.createdAt, user: sanitizeUser(db, actor, user.id) } : null;
      })
      .filter(Boolean);

    const items = db.notifications
      .filter((n) => n.recipientId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 50)
      .map((n) => {
        const actor = n.actorId ? db.users.find((u) => u.id === n.actorId) : null;
        return {
          ...n,
          actor: actor ? sanitizeUser(db, actor, user.id) : null,
        };
      });

    res.json({
      items,
      followRequests,
      unreadCount: items.filter((n) => !n.readAt).length + followRequests.length,
      preferences: getUserPreferences(db, user.id),
    });
  });

  app.post('/api/v1/notifications/read-all', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const db = getDb();
    const now = new Date().toISOString();
    for (const n of db.notifications) {
      if (n.recipientId === user.id && !n.readAt) n.readAt = now;
    }
    saveDb(db);
    res.json({ ok: true });
  });

  app.patch('/api/v1/notifications/preferences', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const db = getDb();
    const prefs = getUserPreferences(db, user.id);
    for (const key of ['follows', 'likes', 'comments', 'messages', 'quietMode'] as const) {
      if (typeof req.body?.[key] === 'boolean') prefs[key] = req.body[key];
    }
    saveDb(db);
    res.json({ preferences: prefs });
  });

  // ── Direct Messaging (Idempotent Persistence) ───────────────────────
  app.get('/api/v1/conversations', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const db = getDb();

    const list = db.conversations
      .filter((c) => c.memberIds.includes(user.id))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((c) => {
        const otherId = c.memberIds.find((id) => id !== user.id) ?? user.id;
        const other = db.users.find((u) => u.id === otherId);
        const msgs = db.messages
          .filter((m) => m.conversationId === c.id)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        const lastRead = c.lastReadBy[user.id] ?? '1970-01-01T00:00:00.000Z';
        const unreadCount = msgs.filter((m) => m.senderId !== user.id && m.createdAt > lastRead).length;
        return {
          id: c.id,
          otherUser: other ? sanitizeUser(db, other, user.id) : null,
          lastMessage: msgs[0] ?? null,
          unreadCount,
          updatedAt: c.updatedAt,
        };
      });

    res.json({ conversations: list });
  });

  app.post('/api/v1/conversations', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const targetId = String(req.body?.userId ?? '');
    if (!targetId || targetId === user.id) {
      res.status(400).json({ message: 'Choose another member to message.' });
      return;
    }
    const db = getDb();
    const target = db.users.find((u) => u.id === targetId && u.status === 'ACTIVE');
    if (!target) {
      res.status(404).json({ message: 'User not found.' });
      return;
    }
    if (isBlockedBetween(db, user.id, target.id)) {
      res.status(403).json({ message: 'Cannot message a blocked user.' });
      return;
    }

    let conv = db.conversations.find(
      (c) => c.memberIds.length === 2 && c.memberIds.includes(user.id) && c.memberIds.includes(target.id),
    );
    if (!conv) {
      const now = new Date().toISOString();
      conv = {
        id: crypto.randomUUID(),
        memberIds: [user.id, target.id],
        lastReadBy: { [user.id]: now },
        createdAt: now,
        updatedAt: now,
      };
      db.conversations.push(conv);
      saveDb(db);
    }
    res.status(201).json({ conversationId: conv.id });
  });

  app.get('/api/v1/conversations/:id/messages', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const db = getDb();
    const conv = db.conversations.find((c) => c.id === req.params.id && c.memberIds.includes(user.id));
    if (!conv) {
      res.status(404).json({ message: 'Conversation not found.' });
      return;
    }
    conv.lastReadBy[user.id] = new Date().toISOString();
    saveDb(db);

    const messages = db.messages
      .filter((m) => m.conversationId === conv.id)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

    res.json({ messages });
  });

  app.post('/api/v1/conversations/:id/messages', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const body = String(req.body?.body ?? '').trim();
    const idempotencyKey = String(req.headers['idempotency-key'] ?? req.body?.clientIdempotencyKey ?? crypto.randomUUID()).slice(0, 128);
    if (!body || body.length > 4000) {
      res.status(400).json({ message: 'Message must be between 1 and 4,000 characters.' });
      return;
    }
    const db = getDb();
    const conv = db.conversations.find((c) => c.id === req.params.id && c.memberIds.includes(user.id));
    if (!conv) {
      res.status(404).json({ message: 'Conversation not found.' });
      return;
    }
    const otherId = conv.memberIds.find((id) => id !== user.id);
    if (otherId && isBlockedBetween(db, user.id, otherId)) {
      res.status(403).json({ message: 'Messaging is unavailable because of a block.' });
      return;
    }

    const existing = db.messages.find(
      (m) => m.conversationId === conv.id && m.clientIdempotencyKey === idempotencyKey,
    );
    if (existing) {
      res.json({ message: existing, deduplicated: true });
      return;
    }

    const now = new Date().toISOString();
    const message = {
      id: crypto.randomUUID(),
      conversationId: conv.id,
      senderId: user.id,
      body,
      clientIdempotencyKey: idempotencyKey,
      createdAt: now,
    };
    db.messages.push(message);
    conv.updatedAt = now;
    conv.lastReadBy[user.id] = now;
    saveDb(db);
    res.status(201).json({ message });
  });

  // ── Safety, Block, Mute, Report, Export & Delete ────────────────────
  app.post('/api/v1/users/:id/block', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const targetId = String(req.params.id ?? '');
    if (targetId === user.id) {
      res.status(400).json({ message: 'You cannot block yourself.' });
      return;
    }
    const db = getDb();
    const idx = db.blocks.findIndex((b) => b.blockerId === user.id && b.blockedId === targetId);
    if (idx >= 0) {
      db.blocks.splice(idx, 1);
      saveDb(db);
      res.json({ isBlocked: false });
      return;
    }
    db.blocks.push({ blockerId: user.id, blockedId: targetId, createdAt: new Date().toISOString() });
    // Remove follow relationships both ways
    db.follows = db.follows.filter(
      (f) => !(f.followerId === user.id && f.followedId === targetId) && !(f.followerId === targetId && f.followedId === user.id),
    );
    saveDb(db);
    res.json({ isBlocked: true });
  });

  app.post('/api/v1/users/:id/mute', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const targetId = String(req.params.id ?? '');
    const db = getDb();
    const idx = db.mutes.findIndex((m) => m.muterId === user.id && m.mutedId === targetId);
    if (idx >= 0) {
      db.mutes.splice(idx, 1);
      saveDb(db);
      res.json({ isMuted: false });
      return;
    }
    db.mutes.push({ muterId: user.id, mutedId: targetId, createdAt: new Date().toISOString() });
    saveDb(db);
    res.json({ isMuted: true });
  });

  app.post('/api/v1/reports', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const targetType = req.body?.targetType;
    const targetId = String(req.body?.targetId ?? '');
    const reason = String(req.body?.reason ?? '').trim().slice(0, 120);
    const details = String(req.body?.details ?? '').trim().slice(0, 1000);
    if (!['USER', 'POST', 'COMMENT'].includes(targetType) || !targetId || !reason) {
      res.status(400).json({ message: 'Valid target and reason are required.' });
      return;
    }
    const db = getDb();
    const report = {
      id: crypto.randomUUID(),
      reporterId: user.id,
      targetType,
      targetId,
      reason,
      details,
      status: 'OPEN' as const,
      createdAt: new Date().toISOString(),
    };
    db.reports.push(report);
    saveDb(db);
    res.status(201).json({ reportId: report.id });
  });

  app.get('/api/v1/account/privacy-lists', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const db = getDb();
    const blocked = db.blocks
      .filter((b) => b.blockerId === user.id)
      .map((b) => db.users.find((u) => u.id === b.blockedId))
      .filter(Boolean)
      .map((u) => sanitizeUser(db, u!, user.id));
    const muted = db.mutes
      .filter((m) => m.muterId === user.id)
      .map((m) => db.users.find((u) => u.id === m.mutedId))
      .filter(Boolean)
      .map((u) => sanitizeUser(db, u!, user.id));
    res.json({ blocked, muted });
  });

  app.get('/api/v1/account/export', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const db = getDb();
    const payload = {
      exportedAt: new Date().toISOString(),
      account: sanitizeUser(db, user, user.id),
      posts: db.posts.filter((p) => p.authorId === user.id),
      comments: db.comments.filter((c) => c.authorId === user.id),
      bookmarks: db.bookmarks.filter((b) => b.userId === user.id),
      follows: db.follows.filter((f) => f.followerId === user.id || f.followedId === user.id),
      messagesSent: db.messages.filter((m) => m.senderId === user.id),
    };
    res.setHeader('Content-Disposition', `attachment; filename="aevora-export-${user.username}.json"`);
    res.json(payload);
  });

  app.delete('/api/v1/account', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const db = getDb();
    const target = db.users.find((u) => u.id === user.id);
    if (!target) return;
    target.status = 'DELETED';
    target.email = `deleted-${target.id}@invalid`;
    target.normalizedEmail = target.email;
    target.displayName = 'Deleted Account';
    target.bio = '';
    target.passwordHash = '!DELETED!';
    db.sessions = db.sessions.filter((s) => s.userId !== user.id);
    for (const p of db.posts) {
      if (p.authorId === user.id) p.deletedAt = new Date().toISOString();
    }
    saveDb(db);
    res.json({ ok: true });
  });

  // ── Moderation & Admin Dashboard (RBAC) ─────────────────────────────
  app.get('/api/v1/admin/bootstrap-status', (req, res) => {
    const db = getDb();
    const hasAdmin = db.users.some((u) => u.role === 'ADMIN');
    const configuredViaEnv = Boolean(process.env.ADMIN_EMAIL);
    res.json({ hasAdmin, canClaim: !hasAdmin && !configuredViaEnv });
  });

  app.post('/api/v1/admin/claim', (req, res) => {
    const user = requireAuth(req, res);
    if (!user) return;
    const db = getDb();
    if (process.env.ADMIN_EMAIL || db.users.some((u) => u.role === 'ADMIN')) {
      res.status(409).json({ message: 'Admin role has already been claimed or configured.' });
      return;
    }
    const target = db.users.find((u) => u.id === user.id)!;
    target.role = 'ADMIN';
    db.moderationActions.push({
      id: crypto.randomUUID(),
      moderatorId: target.id,
      targetType: 'USER',
      targetId: target.id,
      action: 'ADMIN_BOOTSTRAP_CLAIM',
      reason: 'First-run workspace admin role claim.',
      createdAt: new Date().toISOString(),
    });
    saveDb(db);
    res.json({ user: sanitizeUser(db, target, target.id) });
  });

  app.get('/api/v1/admin/overview', (req, res) => {
    const mod = requireModerator(req, res);
    if (!mod) return;
    const db = getDb();
    const reports = db.reports
      .slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((r) => {
        const reporter = db.users.find((u) => u.id === r.reporterId);
        let targetPreview = '';
        if (r.targetType === 'POST') {
          targetPreview = db.posts.find((p) => p.id === r.targetId)?.caption.slice(0, 140) ?? '(post removed)';
        } else if (r.targetType === 'COMMENT') {
          targetPreview = db.comments.find((c) => c.id === r.targetId)?.body.slice(0, 140) ?? '(comment removed)';
        } else {
          const u = db.users.find((x) => x.id === r.targetId);
          targetPreview = u ? `@${u.username} (${u.status})` : '(user deleted)';
        }
        return {
          ...r,
          reporterUsername: reporter?.username ?? 'unknown',
          targetPreview,
        };
      });

    const users = db.users
      .filter((u) => !u.isOfficial && u.status !== 'DELETED')
      .map((u) => sanitizeUser(db, u, mod.id));

    const auditLogs = db.moderationActions
      .slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 60)
      .map((a) => ({
        ...a,
        moderatorUsername: db.users.find((u) => u.id === a.moderatorId)?.username ?? 'unknown',
      }));

    res.json({
      stats: {
        users: db.users.filter((u) => u.status === 'ACTIVE').length,
        posts: db.posts.filter((p) => p.status === 'PUBLISHED' && !p.deletedAt).length,
        openReports: db.reports.filter((r) => r.status === 'OPEN').length,
        suspendedUsers: db.users.filter((u) => u.status === 'SUSPENDED').length,
      },
      reports,
      users,
      auditLogs,
    });
  });

  app.post('/api/v1/admin/reports/:id/action', (req, res) => {
    const mod = requireModerator(req, res);
    if (!mod) return;
    const action = String(req.body?.action ?? '');
    const reason = String(req.body?.reason ?? 'Moderator review').trim().slice(0, 400);
    const db = getDb();
    const report = db.reports.find((r) => r.id === req.params.id);
    if (!report) {
      res.status(404).json({ message: 'Report not found.' });
      return;
    }

    if (action === 'remove_content') {
      if (report.targetType === 'POST') {
        const post = db.posts.find((p) => p.id === report.targetId);
        if (post) post.status = 'REMOVED';
      } else if (report.targetType === 'COMMENT') {
        const comment = db.comments.find((c) => c.id === report.targetId);
        if (comment) comment.status = 'REMOVED';
      } else if (report.targetType === 'USER') {
        const target = db.users.find((u) => u.id === report.targetId);
        if (target && !target.isOfficial && target.id !== mod.id) target.status = 'SUSPENDED';
      }
      report.status = 'RESOLVED';
    } else if (action === 'dismiss') {
      report.status = 'REJECTED';
    } else {
      res.status(400).json({ message: 'Unsupported moderation action.' });
      return;
    }

    db.moderationActions.push({
      id: crypto.randomUUID(),
      moderatorId: mod.id,
      targetType: report.targetType,
      targetId: report.targetId,
      action: action.toUpperCase(),
      reason,
      createdAt: new Date().toISOString(),
    });
    saveDb(db);
    res.json({ ok: true });
  });

  app.post('/api/v1/admin/users/:id/status', (req, res) => {
    const mod = requireModerator(req, res);
    if (!mod) return;
    const nextStatus = req.body?.status === 'SUSPENDED' ? 'SUSPENDED' : 'ACTIVE';
    const db = getDb();
    const target = db.users.find((u) => u.id === req.params.id && !u.isOfficial);
    if (!target || target.id === mod.id) {
      res.status(400).json({ message: 'Cannot change status of this account.' });
      return;
    }
    target.status = nextStatus;
    if (nextStatus === 'SUSPENDED') {
      db.sessions = db.sessions.filter((s) => s.userId !== target.id);
    }
    db.moderationActions.push({
      id: crypto.randomUUID(),
      moderatorId: mod.id,
      targetType: 'USER',
      targetId: target.id,
      action: nextStatus === 'SUSPENDED' ? 'SUSPEND_USER' : 'RESTORE_USER',
      reason: String(req.body?.reason ?? 'Admin status update').slice(0, 400),
      createdAt: new Date().toISOString(),
    });
    saveDb(db);
    res.json({ ok: true });
  });

  app.use('/api/v1', (req, res) => {
    res.status(404).json({ message: `No endpoint registered for ${req.method} ${req.originalUrl}` });
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(ROOT_DIR, 'dist');
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, '0.0.0.0', () => {
    process.stdout.write(`AEVORA social server listening on port ${port}\n`);
  });
}

void startServer();
