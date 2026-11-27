import type { BiodataProfile, ProfileFilters } from '../types/matrimonial';

export const HEIGHT_OPTIONS: Array<{ label: string; inches: number }> = (() => {
  const list: Array<{ label: string; inches: number }> = [];
  for (let ft = 4; ft <= 6; ft++) {
    const maxIn = ft === 6 ? 8 : 11;
    const minIn = ft === 4 ? 8 : 0;
    for (let inch = minIn; inch <= maxIn; inch++) {
      list.push({
        label: `${ft}'${inch}"`,
        inches: ft * 12 + inch,
      });
    }
  }
  return list;
})();

export function parseHeightToInches(heightStr?: string | null): number {
  if (!heightStr) return 0;
  const match = String(heightStr).match(/(\d+)\s*(?:'|ft)\s*(\d+)?/i);
  if (!match) return 0;
  const feet = Number(match[1]) || 0;
  const inches = Number(match[2]) || 0;
  return feet * 12 + inches;
}

export function formatHeightFromInches(totalInches: number): string {
  if (!Number.isFinite(totalInches) || totalInches <= 0) return '';
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return `${feet}'${inches}"`;
}

export function calculateAgeFromDob(dobString: string, referenceDate: Date = new Date()): number {
  if (!dobString) return 0;
  const match = dobString.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return 0;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const dob = new Date(year, month, day);
  if (Number.isNaN(dob.getTime())) return 0;

  let age = referenceDate.getFullYear() - dob.getFullYear();
  const m = referenceDate.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && referenceDate.getDate() < dob.getDate())) {
    age--;
  }
  return Math.max(0, age);
}

export function calculateBiodataCompletion(profile: Partial<BiodataProfile>): {
  percentage: number;
  missingFields: string[];
} {
  const requiredChecks: Array<{ key: string; label: string; filled: boolean }> = [
    { key: 'fullName', label: 'Full Name', filled: Boolean(profile.fullName?.trim()) },
    { key: 'dob', label: 'Date of Birth', filled: Boolean(profile.dob?.trim()) },
    { key: 'height', label: 'Height', filled: Boolean(profile.height?.trim()) },
    { key: 'maritalStatus', label: 'Marital Status', filled: Boolean(profile.maritalStatus?.trim()) },
    { key: 'motherTongue', label: 'Mother Tongue', filled: Boolean(profile.motherTongue?.trim()) },
    { key: 'religion', label: 'Religion', filled: Boolean(profile.religion?.trim()) },
    { key: 'about', label: 'About Yourself', filled: Boolean(profile.about && profile.about.trim().length >= 20) },
    { key: 'hobbies', label: 'Hobbies & Interests', filled: Array.isArray(profile.hobbies) && profile.hobbies.length > 0 },
    { key: 'education', label: 'Highest Education', filled: Boolean(profile.education?.trim()) },
    { key: 'occupation', label: 'Occupation', filled: Boolean(profile.occupation?.trim()) },
    { key: 'annualIncome', label: 'Annual Income', filled: Boolean(profile.annualIncome?.trim()) },
    { key: 'workLocation', label: 'Work Location', filled: Boolean(profile.workLocation?.trim()) },
    { key: 'fatherName', label: "Father's Name", filled: Boolean(profile.fatherName?.trim()) },
    { key: 'motherName', label: "Mother's Name", filled: Boolean(profile.motherName?.trim()) },
    { key: 'familyLocation', label: 'Family Location', filled: Boolean(profile.familyLocation?.trim()) },
    { key: 'diet', label: 'Dietary Preference', filled: Boolean(profile.diet?.trim()) },
    { key: 'languagesKnown', label: 'Languages Known', filled: Array.isArray(profile.languagesKnown) && profile.languagesKnown.length > 0 },
    { key: 'prefLocation', label: 'Preferred Partner Location', filled: Boolean(profile.prefLocation?.trim()) },
    { key: 'primaryPhoto', label: 'Profile Photograph', filled: Boolean(profile.primaryPhoto?.trim()) },
  ];

  const filledCount = requiredChecks.filter((item) => item.filled).length;
  const percentage = Math.round((filledCount / requiredChecks.length) * 100);
  const missingFields = requiredChecks.filter((item) => !item.filled).map((item) => item.label);

  return { percentage, missingFields };
}

export function validateBiodataStep(
  step: number,
  profile: Partial<BiodataProfile>
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (step === 1) {
    if (!profile.fullName?.trim()) errors.fullName = 'Full name is required.';
    if (!profile.dob?.trim()) {
      errors.dob = 'Date of birth is required.';
    } else {
      const age = calculateAgeFromDob(profile.dob);
      const minAge = profile.gender === 'Groom' ? 21 : 18;
      if (age < minAge) {
        errors.dob = `Minimum age requirement is ${minAge} years.`;
      }
    }
    if (!profile.height?.trim()) errors.height = 'Height is required.';
    if (!profile.maritalStatus?.trim()) errors.maritalStatus = 'Marital status is required.';
    if (!profile.motherTongue?.trim()) errors.motherTongue = 'Mother tongue is required.';
    if (!profile.managedBy?.trim()) errors.managedBy = 'Please select who manages this profile.';
  } else if (step === 2) {
    if (!profile.religion?.trim()) errors.religion = 'Religion is required.';
    if (!profile.about?.trim() || profile.about.trim().length < 20) {
      errors.about = 'Please share at least 20 characters about yourself.';
    }
    if (!profile.personality?.trim()) errors.personality = 'Personality description is required.';
  } else if (step === 3) {
    if (!profile.education?.trim()) errors.education = 'Highest education is required.';
    if (!profile.occupation?.trim()) errors.occupation = 'Occupation is required.';
    if (!profile.annualIncome?.trim()) errors.annualIncome = 'Annual income bracket is required.';
    if (!profile.workLocation?.trim()) errors.workLocation = 'Work location is required.';
  } else if (step === 4) {
    if (!profile.fatherName?.trim()) errors.fatherName = "Father's name is required.";
    if (!profile.motherName?.trim()) errors.motherName = "Mother's name is required.";
    if (!profile.familyType?.trim()) errors.familyType = 'Family type is required.';
    if (!profile.familyValues?.trim()) errors.familyValues = 'Family values are required.';
    if (!profile.familyLocation?.trim()) errors.familyLocation = 'Family location is required.';
  } else if (step === 5) {
    if (!profile.diet?.trim()) errors.diet = 'Food preference is required.';
    if (!profile.smoking?.trim()) errors.smoking = 'Smoking habit is required.';
    if (!profile.drinking?.trim()) errors.drinking = 'Drinking habit is required.';
    if (!profile.languagesKnown || profile.languagesKnown.length === 0) {
      errors.languagesKnown = 'Add at least one language known.';
    }
  } else if (step === 6) {
    if (!profile.prefAgeMin || !profile.prefAgeMax || profile.prefAgeMin > profile.prefAgeMax) {
      errors.prefAge = 'Enter a valid preferred age range.';
    }
    if (!profile.prefLocation?.trim()) errors.prefLocation = 'Preferred location is required.';
    if (!profile.prefEducation?.trim()) errors.prefEducation = 'Education preference is required.';
  } else if (step === 7) {
    if (!profile.primaryPhoto?.trim()) {
      errors.primaryPhoto = 'Please upload and select a primary profile photograph.';
    }
  }

  return errors;
}

export const DEFAULT_FILTERS: ProfileFilters = {
  gender: 'ALL',
  search: '',
  ageMin: 21,
  ageMax: 45,
  heightMinInches: 56,
  heightMaxInches: 80,
  religion: 'ALL',
  community: 'ALL',
  education: 'ALL',
  occupation: '',
  annualIncome: 'ALL',
  location: 'ALL',
  maritalStatus: 'ALL',
  verifiedOnly: false,
  recentlyJoinedOnly: false,
  sortBy: 'featured',
};

export function filterAndSortProfiles(
  profiles: BiodataProfile[],
  filters: ProfileFilters,
  now: Date = new Date()
): BiodataProfile[] {
  const searchLower = filters.search.trim().toLowerCase();
  const occLower = filters.occupation.trim().toLowerCase();
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;

  const filtered = profiles.filter((p) => {
    if (filters.gender !== 'ALL' && p.gender !== filters.gender) return false;
    if (p.age < filters.ageMin || p.age > filters.ageMax) return false;

    const hInches = p.heightInches || parseHeightToInches(p.height);
    if (hInches > 0 && (hInches < filters.heightMinInches || hInches > filters.heightMaxInches)) {
      return false;
    }

    if (filters.religion !== 'ALL' && p.religion.toLowerCase() !== filters.religion.toLowerCase()) {
      return false;
    }
    if (
      filters.community !== 'ALL' &&
      p.community.toLowerCase() !== filters.community.toLowerCase()
    ) {
      return false;
    }
    if (
      filters.education !== 'ALL' &&
      !p.education.toLowerCase().includes(filters.education.toLowerCase())
    ) {
      return false;
    }
    if (occLower && !p.occupation.toLowerCase().includes(occLower) && !p.company.toLowerCase().includes(occLower)) {
      return false;
    }
    if (
      filters.annualIncome !== 'ALL' &&
      p.annualIncome !== filters.annualIncome
    ) {
      return false;
    }
    if (
      filters.location !== 'ALL' &&
      !p.workLocation.toLowerCase().includes(filters.location.toLowerCase()) &&
      !p.familyLocation.toLowerCase().includes(filters.location.toLowerCase())
    ) {
      return false;
    }
    if (
      filters.maritalStatus !== 'ALL' &&
      p.maritalStatus.toLowerCase() !== filters.maritalStatus.toLowerCase()
    ) {
      return false;
    }
    if (filters.verifiedOnly && !p.verified) return false;
    if (filters.recentlyJoinedOnly) {
      const created = new Date(p.createdAt).getTime();
      if (Number.isFinite(created) && now.getTime() - created > thirtyDaysMs) {
        return false;
      }
    }
    if (searchLower) {
      const haystack = [
        p.fullName,
        p.occupation,
        p.company,
        p.education,
        p.workLocation,
        p.familyLocation,
        p.religion,
        p.community,
        p.about,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(searchLower)) return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (filters.sortBy) {
      case 'recent':
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      case 'age_asc':
        return a.age - b.age;
      case 'age_desc':
        return b.age - a.age;
      case 'views':
        return b.viewsCount - a.viewsCount;
      case 'featured':
      default: {
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        if (a.verified !== b.verified) return a.verified ? -1 : 1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    }
  });
}
