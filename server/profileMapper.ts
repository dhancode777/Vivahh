import type {
  BiodataProfile,
  PhotoVisibility,
  ProfileStatus,
  AccountStatus,
  PaymentStatus,
} from '../src/types/matrimonial';

export interface DbProfileRow {
  id: number;
  user_id: number | null;
  is_demo: number;
  status: ProfileStatus;
  rejection_reason: string | null;
  verified: number;
  featured: number;
  views_count: number;
  completion_pct: number;
  hide_contact: number;
  photo_visibility: PhotoVisibility;
  account_status?: AccountStatus;
  payment_status?: PaymentStatus;
  payment_amount?: number;
  payment_ref?: string | null;
  paid_at?: string | null;

  full_name: string;
  gender: 'Bride' | 'Groom';
  dob: string;
  age: number;
  height: string;
  height_inches: number;
  weight: string;
  marital_status: string;
  mother_tongue: string;
  managed_by: string;

  religion: string;
  community: string;
  sub_community: string;
  about: string;
  personality: string;
  hobbies_json: string;

  education: string;
  college: string;
  occupation: string;
  company: string;
  annual_income: string;
  work_location: string;

  father_name: string;
  father_occupation: string;
  mother_name: string;
  mother_occupation: string;
  brothers: number;
  sisters: number;
  family_type: string;
  family_values: string;
  family_location: string;

  diet: string;
  smoking: string;
  drinking: string;
  languages_known_json: string;
  lifestyle_notes: string;

  pref_age_min: number;
  pref_age_max: number;
  pref_height_min: string;
  pref_height_max: string;
  pref_education: string;
  pref_occupation: string;
  pref_location: string;
  pref_religion: string;
  pref_expectations: string;

  primary_photo: string;
  photos_json: string;
  created_at: string;
  updated_at: string;
}

function safeParseArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function mapDbProfileToClient(
  row: DbProfileRow,
  options?: { isOwner?: boolean; isAdmin?: boolean; isConnected?: boolean }
): BiodataProfile {
  const isOwner = Boolean(options?.isOwner);
  const isAdmin = Boolean(options?.isAdmin);
  const isConnected = Boolean(options?.isConnected);

  const rawPhotos = safeParseArray(row.photos_json);
  let primaryPhoto = row.primary_photo;
  let photos = rawPhotos;

  // Enforce photograph privacy settings for non-owners/non-admins
  if (!isOwner && !isAdmin) {
    if (row.photo_visibility === 'PRIVATE') {
      primaryPhoto = '';
      photos = [];
    } else if (row.photo_visibility === 'CONNECTIONS' && !isConnected) {
      primaryPhoto = '';
      photos = [];
    }
  }

  return {
    id: row.id,
    userId: row.user_id,
    isDemo: row.is_demo === 1,
    status: row.status,
    rejectionReason: isOwner || isAdmin ? row.rejection_reason : null,
    verified: row.verified === 1,
    featured: row.featured === 1,
    viewsCount: row.views_count,
    completionPct: row.completion_pct,
    hideContact: row.hide_contact === 1,
    photoVisibility: row.photo_visibility,
    accountStatus: row.account_status,
    ...(isOwner || isAdmin
      ? {
          paymentStatus: row.payment_status || 'UNPAID',
          paymentAmount: Number(row.payment_amount) || 0,
          paymentRef: row.payment_ref || '',
          paidAt: row.paid_at || null,
        }
      : {}),

    fullName: row.full_name,
    gender: row.gender,
    dob: row.dob,
    age: row.age,
    height: row.height,
    heightInches: row.height_inches,
    weight: row.weight || '',
    maritalStatus: row.marital_status,
    motherTongue: row.mother_tongue,
    managedBy: row.managed_by,

    religion: row.religion,
    community: row.community,
    subCommunity: row.sub_community || '',
    about: row.about,
    personality: row.personality,
    hobbies: safeParseArray(row.hobbies_json),

    education: row.education,
    college: row.college,
    occupation: row.occupation,
    company: row.company,
    annualIncome: row.annual_income,
    workLocation: row.work_location,

    fatherName: row.father_name,
    fatherOccupation: row.father_occupation,
    motherName: row.mother_name,
    motherOccupation: row.mother_occupation,
    brothers: row.brothers,
    sisters: row.sisters,
    familyType: row.family_type,
    familyValues: row.family_values,
    familyLocation: row.family_location,

    diet: row.diet,
    smoking: row.smoking,
    drinking: row.drinking,
    languagesKnown: safeParseArray(row.languages_known_json),
    lifestyleNotes: row.lifestyle_notes || '',

    prefAgeMin: row.pref_age_min,
    prefAgeMax: row.pref_age_max,
    prefHeightMin: row.pref_height_min,
    prefHeightMax: row.pref_height_max,
    prefEducation: row.pref_education,
    prefOccupation: row.pref_occupation,
    prefLocation: row.pref_location,
    prefReligion: row.pref_religion,
    prefExpectations: row.pref_expectations,

    primaryPhoto,
    photos,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
