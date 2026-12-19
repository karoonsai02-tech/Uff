import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export type UserRole = 'USER' | 'MODERATOR' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'SUSPENDED' | 'DELETED';
export type AccountVisibility = 'PUBLIC' | 'PRIVATE';
export type FollowStatus = 'PENDING' | 'ACCEPTED';
export type PostVisibility = 'PUBLIC' | 'FOLLOWERS_ONLY';
export type ReportTargetType = 'USER' | 'POST' | 'COMMENT';
export type ReportStatus = 'OPEN' | 'RESOLVED' | 'REJECTED';

export interface UserRecord {
  id: string;
  email: string;
  normalizedEmail: string;
  username: string;
  normalizedUsername: string;
  passwordHash: string;
  displayName: string;
  bio: string;
  website: string;
  avatarMediaId: string | null;
  accountVisibility: AccountVisibility;
  role: UserRole;
  status: UserStatus;
  isOfficial?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SessionRecord {
  id: string;
  userId: string;
  tokenHash: string;
  deviceLabel: string;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
}

export interface MediaRecord {
  id: string;
  ownerId: string;
  filename: string;
  mimeType: string;
  mediaType: 'IMAGE' | 'VIDEO';
  sizeBytes: number;
  checksum: string;
  createdAt: string;
}

export interface PostRecord {
  id: string;
  authorId: string;
  caption: string;
  mediaId: string | null;
  mediaType: 'IMAGE' | 'VIDEO' | null;
  accentCard?: {
    kicker: string;
    headline: string;
  } | null;
  visibility: PostVisibility;
  hashtags: string[];
  status: 'PUBLISHED' | 'REMOVED';
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface FollowRecord {
  followerId: string;
  followedId: string;
  status: FollowStatus;
  createdAt: string;
}

export interface LikeRecord {
  userId: string;
  postId: string;
  createdAt: string;
}

export interface CommentRecord {
  id: string;
  postId: string;
  authorId: string;
  body: string;
  status: 'VISIBLE' | 'REMOVED' | 'DELETED';
  createdAt: string;
}

export interface BookmarkRecord {
  userId: string;
  postId: string;
  createdAt: string;
}

export interface StoryRecord {
  id: string;
  authorId: string;
  caption: string;
  mediaId: string | null;
  mediaType: 'IMAGE' | 'VIDEO' | null;
  tone: 'obsidian' | 'ivory' | 'champagne';
  viewerIds: string[];
  createdAt: string;
  expiresAt: string;
}

export interface NotificationRecord {
  id: string;
  recipientId: string;
  actorId: string | null;
  type: 'FOLLOW' | 'FOLLOW_REQUEST' | 'FOLLOW_ACCEPTED' | 'LIKE' | 'COMMENT' | 'MODERATION_NOTICE';
  objectType: string;
  objectId: string;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationPreferences {
  userId: string;
  follows: boolean;
  likes: boolean;
  comments: boolean;
  messages: boolean;
  quietMode: boolean;
}

export interface ConversationRecord {
  id: string;
  memberIds: string[];
  lastReadBy: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface MessageRecord {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  clientIdempotencyKey: string;
  createdAt: string;
}

export interface BlockRecord {
  blockerId: string;
  blockedId: string;
  createdAt: string;
}

export interface MuteRecord {
  muterId: string;
  mutedId: string;
  createdAt: string;
}

export interface ReportRecord {
  id: string;
  reporterId: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: string;
  details: string;
  status: ReportStatus;
  createdAt: string;
}

export interface ModerationActionRecord {
  id: string;
  moderatorId: string;
  targetType: ReportTargetType;
  targetId: string;
  action: string;
  reason: string;
  createdAt: string;
}

export interface AevoraDatabase {
  users: UserRecord[];
  sessions: SessionRecord[];
  media: MediaRecord[];
  posts: PostRecord[];
  follows: FollowRecord[];
  likes: LikeRecord[];
  comments: CommentRecord[];
  bookmarks: BookmarkRecord[];
  stories: StoryRecord[];
  notifications: NotificationRecord[];
  preferences: NotificationPreferences[];
  conversations: ConversationRecord[];
  messages: MessageRecord[];
  blocks: BlockRecord[];
  mutes: MuteRecord[];
  reports: ReportRecord[];
  moderationActions: ModerationActionRecord[];
}

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_PATH = path.resolve(DATA_DIR, 'aevora-db.json');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(hexHash, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function extractHashtags(text: string): string[] {
  const matches = text.match(/#[a-zA-Z0-9_]{2,32}/g) ?? [];
  return Array.from(new Set(matches.map((m) => m.slice(1).toLowerCase()))).slice(0, 12);
}

function createInitialDb(): AevoraDatabase {
  const now = Date.now();
  const iso = (offsetMs = 0) => new Date(now + offsetMs).toISOString();
  const aevoraId = '00000000-0000-4000-8000-000000000001';

  return {
    users: [
      {
        id: aevoraId,
        email: 'editorial@aevora.local',
        normalizedEmail: 'editorial@aevora.local',
        username: 'aevora',
        normalizedUsername: 'aevora',
        // Official non-interactive system publication account (no loginable default password)
        passwordHash: '!SYSTEM_LOCKED!',
        displayName: 'AEVORA',
        bio: 'Beyond Connection. A quiet, advertisement-free space for thoughtful photography, stories, and direct conversation.',
        website: '',
        avatarMediaId: null,
        accountVisibility: 'PUBLIC',
        role: 'USER',
        status: 'ACTIVE',
        isOfficial: true,
        createdAt: iso(-1000 * 60 * 60 * 48),
        updatedAt: iso(-1000 * 60 * 60 * 48),
      },
    ],
    sessions: [],
    media: [],
    posts: [
      {
        id: '10000000-0000-4000-8000-000000000001',
        authorId: aevoraId,
        caption:
          'Welcome to AEVORA — Beyond Connection. Free, chronological, and completely free of advertisements or behavioral tracking. Create your account to publish your first photo, video, or essay. #aevora #minimalism #welcome',
        mediaId: null,
        mediaType: null,
        accentCard: {
          kicker: 'Opening Note',
          headline: 'A calmer space designed for people, not algorithms.',
        },
        visibility: 'PUBLIC',
        hashtags: ['aevora', 'minimalism', 'welcome'],
        status: 'PUBLISHED',
        createdAt: iso(-1000 * 60 * 60 * 6),
        updatedAt: iso(-1000 * 60 * 60 * 6),
        deletedAt: null,
      },
      {
        id: '10000000-0000-4000-8000-000000000002',
        authorId: aevoraId,
        caption:
          'Privacy is a baseline, not a feature tier. Switch your account to Private anytime, approve follow requests manually, block or mute cleanly, and export or delete your account whenever you choose. #privacy #design',
        mediaId: null,
        mediaType: null,
        accentCard: {
          kicker: 'Design Principle',
          headline: 'Your circle, your timeline, your data.',
        },
        visibility: 'PUBLIC',
        hashtags: ['privacy', 'design'],
        status: 'PUBLISHED',
        createdAt: iso(-1000 * 60 * 60 * 24),
        updatedAt: iso(-1000 * 60 * 60 * 24),
        deletedAt: null,
      },
      {
        id: '10000000-0000-4000-8000-000000000003',
        authorId: aevoraId,
        caption:
          'Messaging uses TLS in transit and server-side persistence with idempotent delivery so messages are never duplicated or lost on reconnect. We never claim end-to-end encryption without an audited protocol. #transparency #trust',
        mediaId: null,
        mediaType: null,
        accentCard: {
          kicker: 'Messaging Standard',
          headline: 'Honest security over hollow marketing claims.',
        },
        visibility: 'PUBLIC',
        hashtags: ['transparency', 'trust'],
        status: 'PUBLISHED',
        createdAt: iso(-1000 * 60 * 60 * 40),
        updatedAt: iso(-1000 * 60 * 60 * 40),
        deletedAt: null,
      },
    ],
    follows: [],
    likes: [],
    comments: [],
    bookmarks: [],
    stories: [
      {
        id: '20000000-0000-4000-8000-000000000001',
        authorId: aevoraId,
        caption: 'Beyond Connection — share a moment that expires automatically in 24 hours.',
        mediaId: null,
        mediaType: null,
        tone: 'obsidian',
        viewerIds: [],
        createdAt: iso(-1000 * 60 * 30),
        expiresAt: iso(1000 * 60 * 60 * 23.5),
      },
    ],
    notifications: [],
    preferences: [],
    conversations: [],
    messages: [],
    blocks: [],
    mutes: [],
    reports: [],
    moderationActions: [],
  };
}

let cachedDb: AevoraDatabase | null = null;

function ensureDirs(): void {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

export function getDb(): AevoraDatabase {
  if (cachedDb) return cachedDb;
  ensureDirs();
  if (fs.existsSync(DB_PATH)) {
    try {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      cachedDb = JSON.parse(raw) as AevoraDatabase;
      return cachedDb;
    } catch {
      // Recover safely to fresh baseline if file corrupted
    }
  }
  cachedDb = createInitialDb();
  saveDb(cachedDb);
  return cachedDb;
}

export function saveDb(db: AevoraDatabase): void {
  ensureDirs();
  const tmpPath = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
  cachedDb = db;
}

export function getUserPreferences(db: AevoraDatabase, userId: string): NotificationPreferences {
  let prefs = db.preferences.find((p) => p.userId === userId);
  if (!prefs) {
    prefs = {
      userId,
      follows: true,
      likes: true,
      comments: true,
      messages: true,
      quietMode: false,
    };
    db.preferences.push(prefs);
  }
  return prefs;
}

export function isBlockedBetween(db: AevoraDatabase, a: string, b: string): boolean {
  return db.blocks.some(
    (blk) => (blk.blockerId === a && blk.blockedId === b) || (blk.blockerId === b && blk.blockedId === a),
  );
}

export function isFollowingAccepted(db: AevoraDatabase, followerId: string, followedId: string): boolean {
  return db.follows.some(
    (f) => f.followerId === followerId && f.followedId === followedId && f.status === 'ACCEPTED',
  );
}

export function canViewUserContent(db: AevoraDatabase, viewerId: string | null, owner: UserRecord): boolean {
  if (owner.status !== 'ACTIVE') return false;
  if (viewerId && viewerId === owner.id) return true;
  if (viewerId && isBlockedBetween(db, viewerId, owner.id)) return false;
  if (owner.accountVisibility === 'PUBLIC') return true;
  if (!viewerId) return false;
  return isFollowingAccepted(db, viewerId, owner.id);
}

export function sanitizeUser(db: AevoraDatabase, user: UserRecord, viewerId: string | null) {
  const followerCount = db.follows.filter((f) => f.followedId === user.id && f.status === 'ACCEPTED').length;
  const followingCount = db.follows.filter((f) => f.followerId === user.id && f.status === 'ACCEPTED').length;
  const postCount = db.posts.filter((p) => p.authorId === user.id && !p.deletedAt && p.status === 'PUBLISHED').length;
  const followEdge = viewerId ? db.follows.find((f) => f.followerId === viewerId && f.followedId === user.id) : null;
  const isBlocked = viewerId ? db.blocks.some((b) => b.blockerId === viewerId && b.blockedId === user.id) : false;
  const isMuted = viewerId ? db.mutes.some((m) => m.muterId === viewerId && m.mutedId === user.id) : false;

  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    bio: user.bio,
    website: user.website,
    avatarUrl: user.avatarMediaId ? `/api/v1/media/${user.avatarMediaId}` : null,
    accountVisibility: user.accountVisibility,
    role: user.role,
    status: user.status,
    isOfficial: Boolean(user.isOfficial),
    createdAt: user.createdAt,
    counts: {
      posts: postCount,
      followers: followerCount,
      following: followingCount,
    },
    relation: viewerId
      ? {
          isSelf: viewerId === user.id,
          followStatus: followEdge ? followEdge.status : 'NONE',
          isBlocked,
          isMuted,
        }
      : {
          isSelf: false,
          followStatus: 'NONE',
          isBlocked: false,
          isMuted: false,
        },
  };
}
