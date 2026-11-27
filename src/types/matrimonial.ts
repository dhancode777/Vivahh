export type UserRole = 'BRIDE' | 'GROOM' | 'ADMIN';
export type AccountStatus = 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED' | 'DELETED';
export type ProfileStatus = 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'CORRECTIONS_NEEDED';
export type PhotoVisibility = 'PUBLIC' | 'CONNECTIONS' | 'PRIVATE';
export type InterestStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';
export type PaymentStatus = 'UNPAID' | 'PAID';
export type PaymentMethod = 'UPI' | 'CARD' | 'NETBANKING';

export interface PaymentConfig {
  feeInr: number;
  instructions: string;
}

export interface PaymentRecord {
  id: number;
  userId: number;
  profileId: number;
  memberName: string;
  memberEmail: string;
  amountInr: number;
  paymentMethod: PaymentMethod;
  paymentRef: string;
  payerDetail: string;
  status: 'PAID';
  createdAt: string;
}

export interface UserSession {
  id: number;
  fullName: string;
  email: string;
  mobile: string;
  role: UserRole;
  gender: 'Bride' | 'Groom' | 'Admin';
  dob: string;
  accountStatus: AccountStatus;
  createdAt: string;
}

export interface BiodataProfile {
  id: number;
  userId: number | null;
  isDemo: boolean;
  status: ProfileStatus;
  rejectionReason?: string | null;
  verified: boolean;
  featured: boolean;
  viewsCount: number;
  completionPct: number;
  hideContact: boolean;
  photoVisibility: PhotoVisibility;
  accountStatus?: AccountStatus;
  paymentStatus?: PaymentStatus;
  paymentAmount?: number;
  paymentRef?: string;
  paidAt?: string | null;

  // Step 1: Basic
  fullName: string;
  gender: 'Bride' | 'Groom';
  dob: string;
  age: number;
  height: string;
  heightInches: number;
  weight?: string;
  maritalStatus: string;
  motherTongue: string;
  managedBy: string;

  // Step 2: Personal
  religion: string;
  community: string;
  subCommunity?: string;
  about: string;
  personality: string;
  hobbies: string[];

  // Step 3: Education & Career
  education: string;
  college: string;
  occupation: string;
  company: string;
  annualIncome: string;
  workLocation: string;

  // Step 4: Family
  fatherName: string;
  fatherOccupation: string;
  motherName: string;
  motherOccupation: string;
  brothers: number;
  sisters: number;
  familyType: string;
  familyValues: string;
  familyLocation: string;

  // Step 5: Lifestyle
  diet: string;
  smoking: string;
  drinking: string;
  languagesKnown: string[];
  lifestyleNotes?: string;

  // Step 6: Partner Preferences
  prefAgeMin: number;
  prefAgeMax: number;
  prefHeightMin: string;
  prefHeightMax: string;
  prefEducation: string;
  prefOccupation: string;
  prefLocation: string;
  prefReligion: string;
  prefExpectations: string;

  // Step 7: Photos
  primaryPhoto: string;
  photos: string[];

  createdAt: string;
  updatedAt: string;
}

export interface InterestItem {
  id: number;
  senderProfileId: number;
  receiverProfileId: number;
  status: InterestStatus;
  message: string;
  createdAt: string;
  updatedAt: string;
  otherProfile?: BiodataProfile;
}

export interface MessageItem {
  id: number;
  conversationId: number;
  senderUserId: number;
  receiverUserId: number;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface ConversationSummary {
  id: number;
  otherUserId: number;
  otherProfileId: number | null;
  otherName: string;
  otherPhoto: string;
  otherOccupation: string;
  lastMessage: string;
  lastMessageAt: string;
  unreadCount: number;
}

export interface NotificationItem {
  id: number;
  userId: number;
  title: string;
  body: string;
  type: string;
  isRead: boolean;
  link?: string | null;
  createdAt: string;
}

export interface SuccessStory {
  id: number;
  coupleNames: string;
  location: string;
  weddingDate: string;
  story: string;
  quote: string;
  imageUrl: string;
  isDemo: boolean;
  published: boolean;
  createdAt: string;
}

export interface TestimonialItem {
  id: string;
  author: string;
  relation: string;
  city: string;
  quote: string;
  outcome: string;
}

export interface CategoryConfig {
  religions: string[];
  communities: string[];
  locations: string[];
  educations: string[];
  maritalStatuses: string[];
  motherTongues: string[];
}

export interface HomepageContent {
  heroTitle: string;
  heroSubtitle: string;
  heroImage: string;
  promoTitle: string;
  promoSubtitle: string;
  whyChooseUs: Array<{ title: string; description: string }>;
  testimonials: TestimonialItem[];
  categories: CategoryConfig;
}

export interface ProfileFilters {
  gender: 'ALL' | 'Bride' | 'Groom';
  search: string;
  ageMin: number;
  ageMax: number;
  heightMinInches: number;
  heightMaxInches: number;
  religion: string;
  community: string;
  education: string;
  occupation: string;
  annualIncome: string;
  location: string;
  maritalStatus: string;
  verifiedOnly: boolean;
  recentlyJoinedOnly: boolean;
  sortBy: 'featured' | 'recent' | 'age_asc' | 'age_desc' | 'views';
}

export interface AdminLog {
  id: number;
  adminId: number;
  adminName?: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt: string;
}

export interface ProfileReport {
  id: number;
  reporterId: number;
  reporterName?: string;
  targetProfileId: number;
  targetName?: string;
  reason: string;
  details: string;
  status: 'OPEN' | 'REVIEWED' | 'RESOLVED';
  createdAt: string;
}
