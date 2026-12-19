export interface UserSummary {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  website: string;
  avatarUrl: string | null;
  accountVisibility: 'PUBLIC' | 'PRIVATE';
  role: 'USER' | 'MODERATOR' | 'ADMIN';
  status: 'ACTIVE' | 'SUSPENDED' | 'DELETED';
  isOfficial: boolean;
  createdAt: string;
  counts: {
    posts: number;
    followers: number;
    following: number;
  };
  relation: {
    isSelf: boolean;
    followStatus: 'NONE' | 'PENDING' | 'ACCEPTED';
    isBlocked: boolean;
    isMuted: boolean;
  };
}

export interface NotificationPrefs {
  userId: string;
  follows: boolean;
  likes: boolean;
  comments: boolean;
  messages: boolean;
  quietMode: boolean;
}

export interface PostItem {
  id: string;
  caption: string;
  mediaUrl: string | null;
  mediaType: 'IMAGE' | 'VIDEO' | null;
  accentCard: { kicker: string; headline: string } | null;
  visibility: 'PUBLIC' | 'FOLLOWERS_ONLY';
  hashtags: string[];
  createdAt: string;
  updatedAt: string;
  author: UserSummary;
  likeCount: number;
  commentCount: number;
  isLiked: boolean;
  isBookmarked: boolean;
}

export interface CommentItem {
  id: string;
  postId: string;
  body: string;
  createdAt: string;
  author: UserSummary | null;
  canDelete: boolean;
}

export interface StoryItem {
  id: string;
  caption: string;
  mediaUrl: string | null;
  mediaType: 'IMAGE' | 'VIDEO' | null;
  tone: 'obsidian' | 'ivory' | 'champagne';
  viewerCount: number;
  hasViewed: boolean;
  createdAt: string;
  expiresAt: string;
  author: UserSummary;
}

export interface NotificationItem {
  id: string;
  type: 'FOLLOW' | 'FOLLOW_REQUEST' | 'FOLLOW_ACCEPTED' | 'LIKE' | 'COMMENT' | 'MODERATION_NOTICE';
  objectType: string;
  objectId: string;
  readAt: string | null;
  createdAt: string;
  actor: UserSummary | null;
}

export interface ConversationSummary {
  id: string;
  otherUser: UserSummary | null;
  lastMessage: MessageItem | null;
  unreadCount: number;
  updatedAt: string;
}

export interface MessageItem {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  clientIdempotencyKey: string;
  createdAt: string;
}

export interface ReportRow {
  id: string;
  reporterUsername: string;
  targetType: 'USER' | 'POST' | 'COMMENT';
  targetId: string;
  targetPreview: string;
  reason: string;
  details: string;
  status: 'OPEN' | 'RESOLVED' | 'REJECTED';
  createdAt: string;
}

export interface AuditLogRow {
  id: string;
  moderatorUsername: string;
  targetType: 'USER' | 'POST' | 'COMMENT';
  targetId: string;
  action: string;
  reason: string;
  createdAt: string;
}

export type AppView = 'home' | 'discover' | 'messages' | 'activity' | 'profile' | 'admin';
