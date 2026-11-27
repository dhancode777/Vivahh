import { useCallback, useEffect, useState } from 'react';
import { Filter, Search, SlidersHorizontal, X } from 'lucide-react';
import { ProfileCard } from '../components/common/ProfileCard';
import { Button, Card, Input, Select, Skeleton } from '../components/ui/Primitives';
import { apiFetch } from '../services/api';
import { useLanguage } from '../context/LanguageContext';
import { DEFAULT_FILTERS, HEIGHT_OPTIONS } from '../utils/biodataLogic';
import type { BiodataProfile, ProfileFilters } from '../types/matrimonial';

interface DiscoveryPageProps {
  initialFilters?: Partial<ProfileFilters>;
  shortlistedIds: number[];
  sentInterestProfileIds: number[];
  onNavigate: (path: string) => void;
  onToggleShortlist: (id: number) => void;
  onSendInterest: (id: number) => void;
}

export function DiscoveryPage({
  initialFilters,
  shortlistedIds,
  sentInterestProfileIds,
  onNavigate,
  onToggleShortlist,
  onSendInterest,
}: DiscoveryPageProps) {
  const { t, trValue } = useLanguage();
  const [filters, setFilters] = useState<ProfileFilters>({
    ...DEFAULT_FILTERS,
    ...initialFilters,
  });
  const [profiles, setProfiles] = useState<BiodataProfile[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const loadProfiles = useCallback(async (f: ProfileFilters, targetPage: number) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        gender: f.gender,
        search: f.search,
        ageMin: String(f.ageMin),
        ageMax: String(f.ageMax),
        heightMinInches: String(f.heightMinInches),
        heightMaxInches: String(f.heightMaxInches),
        religion: f.religion,
        community: f.community,
        education: f.education,
        occupation: f.occupation,
        annualIncome: f.annualIncome,
        location: f.location,
        maritalStatus: f.maritalStatus,
        verifiedOnly: String(f.verifiedOnly),
        recentlyJoinedOnly: String(f.recentlyJoinedOnly),
        sortBy: f.sortBy,
        page: String(targetPage),
        pageSize: '9',
      });
      const data = await apiFetch<{
        profiles: BiodataProfile[];
        total: number;
        page: number;
        totalPages: number;
      }>(`/api/profiles?${params.toString()}`);
      setProfiles(data.profiles);
      setTotal(data.total);
      setTotalPages(data.totalPages);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfiles(filters, page);
  }, [filters, page, loadProfiles]);

  const updateFilter = <K extends keyof ProfileFilters>(key: K, value: ProfileFilters[K]) => {
    setPage(1);
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const resetFilters = () => {
    setPage(1);
    setFilters(DEFAULT_FILTERS);
  };

  const filterForm = (
    <div className="space-y-5">
      <div>
        <span className="block text-xs font-medium text-[#5A544F] mb-2">{t('browse.lookingFor')}</span>
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#F3EEE6] rounded-lg">
          {(['ALL', 'Bride', 'Groom'] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => updateFilter('gender', g)}
              className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                filters.gender === g ? 'bg-white text-[#252525] shadow-sm' : 'text-[#77716D] hover:text-[#252525]'
              }`}
            >
              {g === 'ALL' ? t('browse.all') : trValue(g)}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Input
          label={t('browse.minAge')}
          type="number"
          min={18}
          max={70}
          value={filters.ageMin}
          onChange={(e) => updateFilter('ageMin', Number(e.target.value) || 18)}
        />
        <Input
          label={t('browse.maxAge')}
          type="number"
          min={18}
          max={75}
          value={filters.ageMax}
          onChange={(e) => updateFilter('ageMax', Number(e.target.value) || 45)}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Select
          label={t('browse.minHeight')}
          value={filters.heightMinInches}
          onChange={(e) => updateFilter('heightMinInches', Number(e.target.value))}
        >
          {HEIGHT_OPTIONS.map((h) => (
            <option key={h.inches} value={h.inches}>
              {h.label}
            </option>
          ))}
        </Select>
        <Select
          label={t('browse.maxHeight')}
          value={filters.heightMaxInches}
          onChange={(e) => updateFilter('heightMaxInches', Number(e.target.value))}
        >
          {HEIGHT_OPTIONS.map((h) => (
            <option key={h.inches} value={h.inches}>
              {h.label}
            </option>
          ))}
        </Select>
      </div>

      <Select
        label={t('browse.religion')}
        value={filters.religion}
        onChange={(e) => updateFilter('religion', e.target.value)}
      >
        <option value="ALL">{t('browse.allReligions')}</option>
        {['Hindu', 'Sikh', 'Jain', 'Christian', 'Muslim', 'Parsi', 'Buddhist'].map((r) => (
          <option key={r} value={r}>
            {trValue(r)}
          </option>
        ))}
      </Select>

      <Select
        label={t('browse.community')}
        value={filters.community}
        onChange={(e) => updateFilter('community', e.target.value)}
      >
        <option value="ALL">{t('browse.allCommunities')}</option>
        {['Brahmin', 'Maratha', 'Khatri', 'Agarwal / Baniya', 'Kayastha', 'Patel', 'Iyer / Iyengar'].map(
          (c) => (
            <option key={c} value={c}>
              {trValue(c)}
            </option>
          )
        )}
      </Select>

      <Select
        label={t('browse.location')}
        value={filters.location}
        onChange={(e) => updateFilter('location', e.target.value)}
      >
        <option value="ALL">{t('browse.allCities')}</option>
        {['Mumbai', 'New Delhi', 'Bengaluru', 'Pune', 'Jaipur', 'Hyderabad', 'Chennai', 'Ahmedabad'].map(
          (city) => (
            <option key={city} value={city}>
              {trValue(city)}
            </option>
          )
        )}
      </Select>

      <Select
        label={t('browse.education')}
        value={filters.education}
        onChange={(e) => updateFilter('education', e.target.value)}
      >
        <option value="ALL">{t('browse.anyQualification')}</option>
        <option value="MBA">MBA / PGDM</option>
        <option value="M.Arch">M.Arch / Architecture</option>
        <option value="MD">MD / Medicine</option>
        <option value="MSc">MSc / Finance</option>
        <option value="MS">MS / Engineering</option>
      </Select>

      <Input
        label={t('browse.occupation')}
        value={filters.occupation}
        onChange={(e) => updateFilter('occupation', e.target.value)}
        placeholder={t('browse.occupationPlaceholder')}
      />

      <Select
        label={t('browse.income')}
        value={filters.annualIncome}
        onChange={(e) => updateFilter('annualIncome', e.target.value)}
      >
        <option value="ALL">{t('browse.anyIncome')}</option>
        <option value="₹25L – ₹40L">₹25L – ₹40L</option>
        <option value="₹40L – ₹50L">₹40L – ₹50L</option>
        <option value="₹50L – ₹75L">₹50L – ₹75L</option>
        <option value="₹75L – ₹1Cr">₹75L – ₹1Cr</option>
        <option value="₹1Cr+">₹1Cr+</option>
      </Select>

      <Select
        label={t('browse.maritalStatus')}
        value={filters.maritalStatus}
        onChange={(e) => updateFilter('maritalStatus', e.target.value)}
      >
        <option value="ALL">{t('browse.anyStatus')}</option>
        <option value="Never Married">{trValue('Never Married')}</option>
        <option value="Divorced">{trValue('Divorced')}</option>
        <option value="Widowed">{trValue('Widowed')}</option>
      </Select>

      <div className="space-y-2.5 pt-2 border-t border-[#ECE5DC]">
        <label className="flex items-center gap-2.5 text-sm text-[#3F3A37] cursor-pointer">
          <input
            type="checkbox"
            checked={filters.verifiedOnly}
            onChange={(e) => updateFilter('verifiedOnly', e.target.checked)}
            className="rounded border-[#DCD4C8] text-[#641E32]"
          />
          <span>{t('browse.verifiedOnly')}</span>
        </label>
        <label className="flex items-center gap-2.5 text-sm text-[#3F3A37] cursor-pointer">
          <input
            type="checkbox"
            checked={filters.recentlyJoinedOnly}
            onChange={(e) => updateFilter('recentlyJoinedOnly', e.target.checked)}
            className="rounded border-[#DCD4C8] text-[#641E32]"
          />
          <span>{t('browse.recentOnly')}</span>
        </label>
      </div>

      <Button type="button" variant="outline" size="sm" className="w-full" onClick={resetFilters}>
        {t('browse.resetFilters')}
      </Button>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header & Search */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E8E0D5]">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#641E32] font-medium mb-1">
            {t('browse.eyebrow')}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#252525]">
            {t('browse.title')}
          </h1>
          <p className="text-sm text-[#77716D] mt-1 tabular-nums">
            {t('browse.showing')} {total} {total === 1 ? t('browse.approvedSingular') : t('browse.approvedPlural')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-72">
            <Search className="w-4 h-4 text-[#77716D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search profiles"
              value={filters.search}
              onChange={(e) => updateFilter('search', e.target.value)}
              placeholder={t('browse.searchPlaceholder')}
              className="w-full rounded-lg border border-[#DCD4C8] bg-white pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#641E32]"
            />
          </div>

          <Select
            aria-label="Sort profiles"
            value={filters.sortBy}
            onChange={(e) => updateFilter('sortBy', e.target.value as ProfileFilters['sortBy'])}
            className="w-auto min-w-[150px]"
          >
            <option value="featured">{t('browse.sortFeatured')}</option>
            <option value="recent">{t('browse.sortRecent')}</option>
            <option value="age_asc">{t('browse.sortAgeAsc')}</option>
            <option value="age_desc">{t('browse.sortAgeDesc')}</option>
            <option value="views">{t('browse.sortViews')}</option>
          </Select>

          <Button
            type="button"
            variant="outline"
            className="lg:hidden"
            onClick={() => setMobileDrawerOpen(true)}
          >
            <SlidersHorizontal className="w-4 h-4" />
            {t('browse.filtersBtn')}
          </Button>
        </div>
      </div>

      <div className="pt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Desktop Sidebar Filters */}
        <aside className="hidden lg:block lg:col-span-3">
          <Card className="p-5 sticky top-24">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#EFE9E0]">
              <h2 className="font-serif text-xl font-semibold flex items-center gap-2">
                <Filter className="w-4 h-4 text-[#641E32]" />
                {t('browse.refine')}
              </h2>
            </div>
            {filterForm}
          </Card>
        </aside>

        {/* Results Grid */}
        <div className="lg:col-span-9 space-y-8">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <Card key={i} className="overflow-hidden">
                  <Skeleton className="aspect-[3/4] w-full rounded-none" />
                  <div className="p-5 space-y-3">
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-3 w-3/4" />
                    <Skeleton className="h-9 w-full" />
                  </div>
                </Card>
              ))}
            </div>
          ) : profiles.length === 0 ? (
            <Card className="p-12 text-center space-y-4">
              <p className="font-serif text-2xl font-semibold text-[#252525]">
                {t('browse.noMatchesTitle')}
              </p>
              <p className="text-sm text-[#77716D] max-w-md mx-auto">
                {t('browse.noMatchesDesc')}
              </p>
              <Button type="button" variant="outline" onClick={resetFilters}>
                {t('browse.clearFilters')}
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {profiles.map((profile) => (
                <ProfileCard
                  key={profile.id}
                  profile={profile}
                  shortlisted={shortlistedIds.includes(profile.id)}
                  interestSent={sentInterestProfileIds.includes(profile.id)}
                  onViewProfile={(id) => onNavigate(`/profile/${id}`)}
                  onToggleShortlist={onToggleShortlist}
                  onSendInterest={onSendInterest}
                />
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                {t('browse.previous')}
              </Button>
              <span className="text-sm text-[#5A544F] tabular-nums">
                {t('browse.page')} {page} {t('browse.of')} {totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                {t('browse.next')}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-[75] lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileDrawerOpen(false)} />
          <div className="relative ml-auto w-full max-w-xs bg-[#FAF8F4] h-full overflow-y-auto p-6 shadow-xl">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#E5DDD2]">
              <h2 className="font-serif text-2xl font-semibold">{t('browse.filtersBtn')}</h2>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close filters"
                className="p-2 rounded-lg hover:bg-[#EFE9E0]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {filterForm}
            <div className="pt-4">
              <Button type="button" className="w-full" onClick={() => setMobileDrawerOpen(false)}>
                {t('browse.applyFilters')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
