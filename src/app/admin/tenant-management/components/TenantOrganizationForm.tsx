'use client';

import { useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { useRouter } from 'next/navigation';
import type { TenantOrganizationDTO, TenantOrganizationFormDTO } from '@/app/admin/tenant-management/types';
import { getTenantDomainFormatError, normalizeTenantDomain } from '@/lib/tenantDomainValidation';
import { getWebsiteUrlFormatError, normalizeWebsiteUrl } from '@/lib/websiteUrlValidation';
import { isTenantOrganizationDomainAvailableServer } from '@/app/admin/tenant-management/organizations/domainServerActions';
import { isOrganizationNameAvailableServer } from '@/app/admin/tenant-management/organizations/nameServerActions';
import AddressFieldsSection from '@/components/admin/AddressFieldsSection';
import DescriptionTextareaField from '@/components/admin/DescriptionTextareaField';
import EventFormHelpTooltip from '@/components/EventFormHelpTooltip';
import {
  AdminViewSectionCard,
  AdminViewSubsection,
  ADMIN_VIEW_TONES,
} from '@/components/admin/AdminViewSectionCard';

function SectionSvgIcon({ d, d2 }: { d: string; d2?: string }) {
  return (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d} />
      {d2 ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d2} /> : null}
    </svg>
  );
}

interface TenantOrganizationFormProps {
  initialData?: TenantOrganizationDTO;
  onSubmit: (data: TenantOrganizationFormDTO) => Promise<void>;
  onCancel?: () => void;
  loading?: boolean;
  mode: 'create' | 'edit';
}

export default function TenantOrganizationForm({
  initialData,
  onSubmit,
  onCancel,
  loading = false,
  mode,
}: TenantOrganizationFormProps) {
  const router = useRouter();
  const [formSubmitError, setFormSubmitError] = useState<string | null>(null);
  const initialMonthlyFee = Number(initialData?.monthlyFeeUsd ?? 0);
  const [displayMonthlyFee, setDisplayMonthlyFee] = useState(
    Number.isFinite(initialMonthlyFee) ? initialMonthlyFee.toFixed(2) : '0.00',
  );

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
    clearErrors,
    setValue,
    watch,
  } = useForm<TenantOrganizationFormDTO>({
    defaultValues: {
      organizationName: initialData?.organizationName || '',
      domain: initialData?.domain || '',
      primaryColor: initialData?.primaryColor || '#3B82F6',
      secondaryColor: initialData?.secondaryColor || '#10B981',
      logoUrl: initialData?.logoUrl || '',
      contactEmail: initialData?.contactEmail || '',
      contactPhone: initialData?.contactPhone || '',
      contactPersonName: initialData?.contactPersonName || '',
      subscriptionPlan: initialData?.subscriptionPlan || '',
      subscriptionStatus: initialData?.subscriptionStatus || '',
      subscriptionStartDate: initialData?.subscriptionStartDate || '',
      subscriptionEndDate: initialData?.subscriptionEndDate || '',
      monthlyFeeUsd: initialData?.monthlyFeeUsd || 0,
      stripeCustomerId: initialData?.stripeCustomerId || '',
      isActive: initialData?.isActive ?? true,
      description: initialData?.description || '',
      addressLine1: initialData?.addressLine1 || '',
      addressLine2: initialData?.addressLine2 || '',
      city: initialData?.city || '',
      stateProvince: initialData?.stateProvince || '',
      zipCode: initialData?.zipCode || '',
      country: initialData?.country || '',
      websiteUrl: initialData?.websiteUrl || '',
      retailerTypeCode: initialData?.retailerTypeCode === 'GAS_STATION_ENT' ? 'GAS_STATION' : (initialData?.retailerTypeCode || ''),
      retailerSizeBandCode: initialData?.retailerSizeBandCode || '',
    }
  });

  // Watch form values for real-time updates
  const watchedValues = watch();

  const domainField = register('domain', {
    validate: (value) => {
      if (!(value || '').trim()) return true;
      const formatError = getTenantDomainFormatError(value || '');
      return formatError || true;
    },
  });

  const websiteUrlField = register('websiteUrl', {
    validate: (value) => {
      const formatError = getWebsiteUrlFormatError(value || '');
      return formatError || true;
    },
  });

  const validateDomainAvailability = useCallback(
    async (rawDomain: string): Promise<string | null> => {
      const formatError = getTenantDomainFormatError(rawDomain);
      if (formatError) {
        return formatError;
      }

      try {
        const result = await isTenantOrganizationDomainAvailableServer(
          rawDomain,
          mode === 'edit' ? initialData?.id : undefined,
        );
        if (!result.available) {
          return result.message || 'This domain is already registered.';
        }
        return null;
      } catch {
        return 'Could not verify domain availability. Try again.';
      }
    },
    [initialData?.id, mode],
  );

  const validateOrganizationName = useCallback(
    async (rawName: string): Promise<string | null> => {
      const trimmed = rawName.trim();
      if (!trimmed) {
        return 'Organization name is required';
      }
      try {
        const result = await isOrganizationNameAvailableServer(
          trimmed,
          mode === 'edit' ? initialData?.id : undefined,
        );
        if (!result.available) {
          return result.message || 'An organization with this name already exists.';
        }
        return null;
      } catch {
        return 'Could not verify the organization name. Try again.';
      }
    },
    [initialData?.id, mode],
  );

  const handleOrganizationNameBlur = async (rawName: string) => {
    const trimmed = rawName.trim();
    if (trimmed !== rawName) {
      setValue('organizationName', trimmed, { shouldValidate: true });
    }
    const nameError = await validateOrganizationName(trimmed);
    if (nameError) {
      setError('organizationName', { type: 'validate', message: nameError });
      return;
    }
    clearErrors('organizationName');
  };

  const handleWebsiteUrlBlur = (rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (!trimmed) return;
    const normalized = normalizeWebsiteUrl(trimmed);
    if (normalized !== trimmed) {
      setValue('websiteUrl', normalized, { shouldValidate: true });
    }
  };

  // Handle form submission
  const onFormSubmit = async (data: TenantOrganizationFormDTO) => {
    setFormSubmitError(null);
    try {
      const submitData = {
        ...data,
        tenantId: undefined,
        primaryColor: data.primaryColor || '#3B82F6',
        secondaryColor: data.secondaryColor || '#10B981',
      };

      const trimmedName = (submitData.organizationName || '').trim();
      const nameError = await validateOrganizationName(trimmedName);
      if (nameError) {
        setError('organizationName', { type: 'validate', message: nameError });
        setFormSubmitError(nameError);
        return;
      }

      const normalizedDomain = normalizeTenantDomain(submitData.domain || '');
      if (normalizedDomain) {
        const domainError = await validateDomainAvailability(normalizedDomain);
        if (domainError) {
          setFormSubmitError(domainError);
          return;
        }
      }

      const formData = {
        ...submitData,
        organizationName: trimmedName,
        domain: normalizedDomain,
        websiteUrl: submitData.websiteUrl?.trim()
          ? normalizeWebsiteUrl(submitData.websiteUrl)
          : '',
        logoUrl: submitData.logoUrl || '',
      };

      await onSubmit(formData);
    } catch (error) {
      console.error('Form submission error:', error);
      setFormSubmitError(
        error instanceof Error ? error.message : 'Failed to save organization. Please try again.',
      );
    }
  };

  const parsedMonthlyFee = parseFloat(displayMonthlyFee);
  const monthlyFeeEnabled = Number.isFinite(parsedMonthlyFee) && parsedMonthlyFee > 0;
  const isActive = watchedValues.isActive ?? true;

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit(onFormSubmit)}
        className="space-y-6"
      >
        {formSubmitError && (
          <div className="rounded-2xl border-2 border-red-200 bg-red-50 px-5 py-4 text-sm font-medium text-red-800 shadow-sm" role="alert">
            {formSubmitError}
          </div>
        )}

        {/* Preserve retailer/subscription/branding fields on save without exposing them in the CRM UI */}
        <input type="hidden" {...register('retailerTypeCode')} />
        <input type="hidden" {...register('retailerSizeBandCode')} />
        <input type="hidden" {...register('primaryColor')} />
        <input type="hidden" {...register('secondaryColor')} />
        <input type="hidden" {...register('logoUrl')} />
        <input type="hidden" {...register('subscriptionPlan')} />
        <input type="hidden" {...register('subscriptionStatus')} />
        <input type="hidden" {...register('subscriptionStartDate')} />
        <input type="hidden" {...register('subscriptionEndDate')} />
        <input type="hidden" {...register('stripeCustomerId')} />

        {/* Company Identity & Domain */}
        <AdminViewSectionCard
          title="Company identity"
          subtitle="Organization name and primary company domain"
          tone={ADMIN_VIEW_TONES.indigo}
          icon={
            <SectionSvgIcon d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
          }
        >
          <div className="flex items-start justify-between gap-3 rounded-xl border-2 border-indigo-200/80 bg-indigo-50/50 px-4 py-3">
            <p className="text-sm text-indigo-950 leading-relaxed">
              {mode === 'create'
                ? 'Creates the client organization. It does not create a website tenant id. Add a tenant settings row after the organization exists.'
                : 'Edit the company and its domain. Website tenant ids are edited on tenant settings.'}
            </p>
            <EventFormHelpTooltip
              fieldName="org-crm-shell"
              title="Organization before Tenant ID"
              customContent={
                <p className="text-sm text-gray-700 leading-relaxed">
                  An organization is the client. Its websites are tenant settings rows, each with its own tenant id.
                  Enter the company domain here when you have one. A website id is created later on tenant settings.
                </p>
              }
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-2">
                Organization Name *
              </label>
              <input
                type="text"
                {...register('organizationName', {
                  required: 'Organization name is required',
                  maxLength: {
                    value: 255,
                    message: 'Organization name must be less than 255 characters'
                  },
                  onBlur: (event) => {
                    void handleOrganizationNameBlur(event.target.value);
                  },
                })}
                className={`mt-1 block w-full border rounded-xl px-4 py-3 text-base bg-white ${
                  errors.organizationName
                    ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                    : 'border-gray-400 focus:border-blue-500 focus:ring-blue-500'
                }`}
                placeholder="e.g., Ford Motors"
              />
              {errors.organizationName && (
                <p className="mt-1 text-sm text-red-600">{errors.organizationName.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-2" htmlFor="domain">
                Domain
              </label>
              <input
                id="domain"
                type="text"
                {...domainField}
                onBlur={(event) => {
                  domainField.onBlur(event);
                  const trimmed = event.target.value.trim();
                  if (!trimmed) return;
                  const normalized = normalizeTenantDomain(trimmed);
                  if (normalized !== trimmed) {
                    setValue('domain', normalized, { shouldValidate: true });
                  }
                }}
                className={`mt-1 block w-full border rounded-xl px-4 py-3 text-base bg-white ${
                  errors.domain
                    ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                    : 'border-gray-400 focus:border-blue-500 focus:ring-blue-500'
                }`}
                placeholder="example.org"
              />
              <p className="mt-1 text-xs text-slate-600">
                The company domain. Leave it empty when the organization does not have one yet.
              </p>
              {errors.domain && (
                <p className="mt-1 text-sm text-red-600">{errors.domain.message}</p>
              )}
            </div>
          </div>
        </AdminViewSectionCard>

        {/* Contact & Billing row on wide screens */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2">
            <AdminViewSectionCard
              title="Contact details"
              subtitle="Primary contact person, email address, and phone number"
              tone={ADMIN_VIEW_TONES.sky}
              icon={
                <SectionSvgIcon
                  d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
                />
              }
            >
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                <div className="md:col-span-2 lg:col-span-1">
                  <label className="block text-sm font-semibold text-slate-800 mb-2">
                    Contact person name *
                  </label>
                  <input
                    type="text"
                    {...register('contactPersonName', {
                      required: 'Contact person name is required',
                      validate: (value) => {
                        const trimmed = (value || '').trim();
                        if (!trimmed || trimmed.toLowerCase() === 'pending') {
                          return 'Enter the contact person name';
                        }
                        return true;
                      },
                      maxLength: {
                        value: 255,
                        message: 'Contact person name must be less than 255 characters',
                      },
                    })}
                    className={`mt-1 block w-full border rounded-xl px-4 py-3 text-base bg-white ${
                      errors.contactPersonName
                        ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                        : 'border-gray-400 focus:border-blue-500 focus:ring-blue-500'
                    }`}
                    placeholder="e.g., Bino Joseph"
                  />
                  {errors.contactPersonName && (
                    <p className="mt-1 text-sm text-red-600">{errors.contactPersonName.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-2">
                    Contact Email *
                  </label>
                  <input
                    type="email"
                    {...register('contactEmail', {
                      required: 'Contact email is required',
                      pattern: {
                        value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                        message: 'Please enter a valid email address'
                      }
                    })}
                    className={`mt-1 block w-full border rounded-xl px-4 py-3 text-base bg-white ${
                      errors.contactEmail
                        ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                        : 'border-gray-400 focus:border-blue-500 focus:ring-blue-500'
                    }`}
                    placeholder="e.g., admin@malayalees-us.org"
                  />
                  {errors.contactEmail && (
                    <p className="mt-1 text-sm text-red-600">{errors.contactEmail.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-2">
                    Contact Phone *
                  </label>
                  <input
                    type="tel"
                    {...register('contactPhone', {
                      required: 'Contact phone is required',
                      validate: (value) =>
                        (value || '').trim() ? true : 'Contact phone is required',
                      maxLength: {
                        value: 50,
                        message: 'Phone number must be less than 50 characters'
                      }
                    })}
                    className={`mt-1 block w-full border rounded-xl px-4 py-3 text-base bg-white ${
                      errors.contactPhone
                        ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                        : 'border-gray-400 focus:border-blue-500 focus:ring-blue-500'
                    }`}
                    placeholder="e.g., +1 (555) 123-4567"
                  />
                  {errors.contactPhone && (
                    <p className="mt-1 text-sm text-red-600">{errors.contactPhone.message}</p>
                  )}
                </div>
              </div>
            </AdminViewSectionCard>
          </div>

          {/* Billing / Monthly Charge */}
          <div id="billing" className="scroll-mt-24">
            <AdminViewSectionCard
              title="Monthly billing"
              subtitle="Organization-level charge in USD"
              tone={ADMIN_VIEW_TONES.emerald}
              icon={
                <SectionSvgIcon d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
              }
            >
              <AdminViewSubsection title="Monthly charge (USD)" tone={ADMIN_VIEW_TONES.teal}>
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="monthlyFeeUsd" className="text-sm font-semibold text-slate-800">
                      Amount
                    </label>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold border ${
                        monthlyFeeEnabled
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                          : 'bg-amber-100 text-amber-800 border-amber-300'
                      }`}
                    >
                      {monthlyFeeEnabled ? 'Enabled' : 'Not enabled'}
                    </span>
                  </div>
                  <div className="relative">
                    <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-slate-500 font-semibold">
                      $
                    </span>
                    <input
                      id="monthlyFeeUsd"
                      type="text"
                      inputMode="decimal"
                      value={displayMonthlyFee}
                      onChange={(event) => {
                        let inputValue = event.target.value;
                        if (inputValue.startsWith('.')) {
                          inputValue = `0${inputValue}`;
                        }
                        setDisplayMonthlyFee(inputValue);
                        const numeric = inputValue === '' || inputValue === '0.' ? 0 : parseFloat(inputValue);
                        setValue('monthlyFeeUsd', Number.isFinite(numeric) ? numeric : 0);
                      }}
                      onBlur={() => {
                        const numeric = parseFloat(displayMonthlyFee) || 0;
                        setValue('monthlyFeeUsd', numeric);
                        setDisplayMonthlyFee(numeric.toFixed(2));
                      }}
                      className="block w-full border border-gray-400 rounded-xl bg-white focus:border-blue-500 focus:ring-blue-500 pl-8 pr-4 py-3 text-base font-mono"
                      placeholder="0.00"
                    />
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    One charge covers every tenant ID under this organization. Above 0.00 enables the charge (tenant IDs stay complimentary). Use 0.00 to leave off.
                  </p>
                </div>
              </AdminViewSubsection>
            </AdminViewSectionCard>
          </div>
        </div>

        {/* Description & Website row on wide screens */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2">
            <AdminViewSectionCard
              title="Description"
              subtitle="Internal notes and summary for this organization"
              tone={ADMIN_VIEW_TONES.violet}
              icon={
                <SectionSvgIcon d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              }
            >
              <DescriptionTextareaField
                register={register}
                currentLength={(watchedValues.description || '').length}
                error={errors.description}
              />
            </AdminViewSectionCard>
          </div>

          {/* Website & Status stacked */}
          <div className="space-y-6">
            <AdminViewSectionCard
              title="Website"
              subtitle="Optional public marketing link"
              tone={ADMIN_VIEW_TONES.teal}
              icon={
                <SectionSvgIcon d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
              }
            >
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-2" htmlFor="websiteUrl">
                  Website URL
                </label>
                <input
                  id="websiteUrl"
                  type="url"
                  {...websiteUrlField}
                  onBlur={(e) => {
                    websiteUrlField.onBlur(e);
                    handleWebsiteUrlBlur(e.target.value);
                  }}
                  className={`mt-1 block w-full border rounded-xl px-4 py-3 text-base bg-white ${
                    errors.websiteUrl
                      ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                      : 'border-gray-400 focus:border-blue-500 focus:ring-blue-500'
                  }`}
                  placeholder="https://www.example.org"
                />
                {errors.websiteUrl && (
                  <p className="mt-1 text-sm text-red-600">{errors.websiteUrl.message}</p>
                )}
                <p className="mt-1.5 text-xs text-slate-600">
                  Optional public marketing link (not the satellite hostname). Leave blank if the company has no website yet.
                </p>
              </div>
            </AdminViewSectionCard>

            <AdminViewSectionCard
              title="Status"
              subtitle="Controls availability for new events and registrations"
              tone={isActive ? ADMIN_VIEW_TONES.cyan : ADMIN_VIEW_TONES.rose}
              icon={
                <SectionSvgIcon d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              }
            >
              <div
                className={`rounded-xl border-2 p-4 transition-colors duration-200 ${
                  isActive
                    ? 'border-emerald-300 bg-emerald-50/70'
                    : 'border-rose-300 bg-rose-50/70'
                }`}
              >
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Active Organization</p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Inactive organizations cannot be used for new events or registrations.
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 flex-shrink-0">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold border ${
                        isActive
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                          : 'bg-rose-100 text-rose-800 border-rose-300'
                      }`}
                    >
                      {isActive ? 'On' : 'Off'}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isActive}
                      aria-label="Active Organization"
                      onClick={() => setValue('isActive', !isActive, { shouldDirty: true })}
                      className={`relative inline-flex h-8 w-14 flex-shrink-0 items-center rounded-full transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
                        isActive
                          ? 'bg-emerald-600 focus-visible:ring-emerald-600'
                          : 'bg-slate-400 focus-visible:ring-slate-500'
                      }`}
                    >
                      <span
                        className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                          isActive ? 'translate-x-7' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>
            </AdminViewSectionCard>
          </div>
        </div>

        {/* Address Information */}
        <AdminViewSectionCard
          title="Address information"
          subtitle="Company mailing address for this organization"
          tone={ADMIN_VIEW_TONES.amber}
          icon={
            <SectionSvgIcon
              d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
              d2="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
            />
          }
        >
          <AddressFieldsSection
            register={register}
            errors={errors}
            requireCoreAddress
          />
        </AdminViewSectionCard>

        {/* Form Actions */}
        <div className="rounded-2xl border-2 border-indigo-200 bg-gradient-to-r from-indigo-50/80 via-white to-emerald-50/80 p-4 sm:px-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <p className="text-xs sm:text-sm text-slate-600">
            Changes are saved when you click{' '}
            <span className="font-semibold text-slate-800">
              {mode === 'create' ? 'Create Organization' : 'Update Organization'}
            </span>
            .
          </p>
          <div className="flex flex-row flex-wrap justify-end gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => (onCancel ? onCancel() : router.push('/admin/tenant-management/organizations'))}
              disabled={isSubmitting || loading}
              className="flex-shrink-0 h-14 rounded-xl bg-blue-100 hover:bg-blue-200 flex items-center justify-center gap-3 transition-all duration-200 motion-safe:hover:scale-105 px-6 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
              title="Cancel"
              aria-label="Cancel"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <span className="font-semibold text-blue-700">Cancel</span>
            </button>
            <button
              type="submit"
              disabled={isSubmitting || loading}
              className={`flex-shrink-0 h-14 rounded-xl flex items-center justify-center gap-3 transition-all duration-200 motion-safe:hover:scale-105 px-6 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 ${
                mode === 'create'
                  ? 'bg-indigo-100 hover:bg-indigo-200'
                  : 'bg-green-100 hover:bg-green-200'
              }`}
              title={isSubmitting || loading ? 'Saving...' : mode === 'create' ? 'Create Organization' : 'Update Organization'}
              aria-label={isSubmitting || loading ? 'Saving...' : mode === 'create' ? 'Create Organization' : 'Update Organization'}
            >
              <div
                className={`flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center ${
                  mode === 'create' ? 'bg-indigo-200' : 'bg-green-200'
                }`}
              >
                {isSubmitting || loading ? (
                  <svg
                    className={`animate-spin w-6 h-6 ${mode === 'create' ? 'text-indigo-600' : 'text-green-600'}`}
                    fill="none"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                ) : (
                  <svg
                    className={`w-6 h-6 ${mode === 'create' ? 'text-indigo-600' : 'text-green-600'}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </div>
              <span className={`font-semibold ${mode === 'create' ? 'text-indigo-700' : 'text-green-700'}`}>
                {isSubmitting || loading ? 'Saving...' : mode === 'create' ? 'Create Organization' : 'Update Organization'}
              </span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
