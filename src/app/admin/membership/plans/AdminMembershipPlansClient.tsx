'use client';

import { useState, useTransition, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import AdminNavigation from '@/components/AdminNavigation';
import { MembershipPlanList } from '@/components/admin/membership/MembershipPlanList';
import { MembershipPlanForm } from '@/components/admin/membership/MembershipPlanForm';
import {
  createMembershipPlanServer,
  updateMembershipPlanServer,
  fetchAllMembershipPlansServer,
} from './ApiServerActions';
import type { MembershipPlanDTO } from '@/types';
import { useRouter } from 'next/navigation';
import { useAdminTenantId } from '@/app/admin/AdminTenantContext';
import AdminTenantFilterField from '@/app/admin/AdminTenantFilterField';
import { CreateTestPlansButton } from './create-test-plans-button';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminPageShell from '@/components/admin/AdminPageShell';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import { ADMIN_VIEW_TONES, AdminViewSectionCard } from '@/components/admin/AdminViewSectionCard';

interface AdminMembershipPlansClientProps {
  plans: MembershipPlanDTO[];
  totalCount: number;
  initialPage: number;
  pageSize: number;
  error: string | null;
}

export function AdminMembershipPlansClient({
  plans: initialPlans,
  totalCount: initialTotalCount,
  initialPage,
  pageSize,
  error,
}: AdminMembershipPlansClientProps) {
  const router = useRouter();
  const tenantId = useAdminTenantId();
  const [plans, setPlans] = useState(initialPlans);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<MembershipPlanDTO | null>(null);
  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);

  // Keep client state in sync when server re-fetches for ?tenant= / page changes
  useEffect(() => {
    setPlans(initialPlans);
    setTotalCount(initialTotalCount);
    setCurrentPage(initialPage);
  }, [initialPlans, initialTotalCount, initialPage]);

  // Load plans when page or tenant changes (client-side pagination after first paint)
  useEffect(() => {
    async function loadPlans() {
      setLoading(true);
      try {
        const result = await fetchAllMembershipPlansServer({
          page: currentPage,
          size: pageSize,
          sort: 'createdAt,desc',
          tenantId,
        });
        setPlans(result.plans);
        setTotalCount(result.totalCount);
      } catch (err) {
        console.error('Failed to reload plans:', err);
      } finally {
        setLoading(false);
      }
    }

    // Only reload if page changed from initial (to avoid reloading on mount)
    if (currentPage !== initialPage) {
      loadPlans();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, tenantId]);

  const buildPlansHref = (page: number) => {
    const params = new URLSearchParams();
    params.set('page', String(page));
    if (tenantId) params.set('tenant', tenantId);
    return `/admin/membership/plans?${params.toString()}`;
  };

  // Pagination handlers
  const handlePrevPage = () => {
    if (currentPage > 0) {
      const newPage = currentPage - 1;
      setCurrentPage(newPage);
      router.push(buildPlansHref(newPage));
    }
  };

  const handleNextPage = () => {
    const totalPages = Math.ceil(totalCount / pageSize) || 1;
    if (currentPage < totalPages - 1) {
      const newPage = currentPage + 1;
      setCurrentPage(newPage);
      router.push(buildPlansHref(newPage));
    }
  };

  const handleEdit = (plan: MembershipPlanDTO) => {
    setEditingPlan(plan);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingPlan(null);
    setFormError(null);
  };

  const handleSubmit = async (formData: Partial<MembershipPlanDTO>) => {
    startTransition(async () => {
      try {
        setFormError(null);

        // VALIDATION: Plan name is required
        if (!formData.planName || !formData.planName.trim()) {
          setFormError('Plan name is required.');
          return;
        }

        // VALIDATION: Plan code is required
        if (!formData.planCode || !formData.planCode.trim()) {
          setFormError('Plan code is required.');
          return;
        }

        // VALIDATION: Plan code minimum length (4 characters)
        if (formData.planCode.trim().length < 4) {
          setFormError('Plan code must be at least 4 characters long.');
          return;
        }

        // VALIDATION: Check for duplicate plan name (case-insensitive) - applies to both create and update
        const normalizedPlanName = formData.planName.trim().toLowerCase();
        const duplicatePlan = plans.find(
          (p) =>
            p.planName?.toLowerCase() === normalizedPlanName &&
            p.id !== editingPlan?.id // Exclude current plan when editing
        );

        if (duplicatePlan) {
          setFormError(
            `A plan with the name "${formData.planName}" already exists. Please use a unique plan name.`
          );
          return;
        }

        // VALIDATION: Check for duplicate plan code (case-insensitive) - applies to both create and update
        const normalizedPlanCode = formData.planCode.trim().toLowerCase();
        const duplicatePlanCode = plans.find(
          (p) =>
            p.planCode?.toLowerCase() === normalizedPlanCode &&
            p.id !== editingPlan?.id // Exclude current plan when editing
        );

        if (duplicatePlanCode) {
          setFormError(
            `A plan with the code "${formData.planCode}" already exists. Plan codes must be unique.`
          );
          return;
        }

        // VALIDATION: Price must be >= $0.60 for subscription plans
        const planType = formData.planType || editingPlan?.planType;
        const price = Number(formData.price) || 0;
        if (planType === 'SUBSCRIPTION') {
          if (price <= 0) {
            setFormError('Subscription plans must have a price greater than zero.');
            return;
          } else if (price < 0.60) {
            setFormError('Subscription plans must have a minimum price of $0.60.');
            return;
          }
        }

        // Clean up form data - remove undefined values and ensure proper types
        const cleanedData: Partial<MembershipPlanDTO> = {
          ...formData,
          // Ensure number fields are properly handled
          maxEventsPerMonth: formData.maxEventsPerMonth === undefined || formData.maxEventsPerMonth === null || formData.maxEventsPerMonth === ''
            ? undefined
            : Number(formData.maxEventsPerMonth),
          maxAttendeesPerEvent: formData.maxAttendeesPerEvent === undefined || formData.maxAttendeesPerEvent === null || formData.maxAttendeesPerEvent === ''
            ? undefined
            : Number(formData.maxAttendeesPerEvent),
          // Ensure price is a number
          price: Number(formData.price) || 0,
          // Ensure trialDays is a number
          trialDays: Number(formData.trialDays) || 0,
          // Keep featuresJson as object - server action will convert to string for backend
          featuresJson: (() => {
            if (typeof formData.featuresJson === 'string') {
              try {
                return JSON.parse(formData.featuresJson);
              } catch {
                return {};
              }
            }
            return formData.featuresJson || {};
          })(),
          // Stripe IDs are created automatically by backend/Stripe API during plan creation
          // They are managed by Stripe integration and should not be sent from frontend
        };

        let updatedPlan: MembershipPlanDTO;

        if (editingPlan?.id) {
          // For update, include id and remove undefined fields
          // Stripe IDs are managed by backend/Stripe API - don't send them in updates
          const { id, createdAt, updatedAt, stripePriceId, stripeProductId, ...updateData } = cleanedData;
          updatedPlan = await updateMembershipPlanServer(editingPlan.id, updateData);
        } else {
          // For create, exclude id and ensure all required fields are present
          // Stripe IDs are created automatically by backend/Stripe API - don't send them
          const { id, createdAt, updatedAt, stripePriceId, stripeProductId, ...createData } = cleanedData;
          updatedPlan = await createMembershipPlanServer(createData as Omit<MembershipPlanDTO, 'id' | 'createdAt' | 'updatedAt'>);
        }

        // Update local state
        if (editingPlan?.id) {
          setPlans((prev) => prev.map((p) => (p.id === updatedPlan.id ? updatedPlan : p)));
        } else {
          // For new plans, add to current page or refresh if needed
          setPlans((prev) => [...prev, updatedPlan]);
          setTotalCount((prev) => prev + 1);
        }

        handleCloseModal();
        // Refresh to get updated data from server
        router.refresh();
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'Failed to save plan');
      }
    });
  };

  if (error) {
    return (
      <AdminPageShell maxWidth="5xl">
        <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-md">
          {error}
        </div>
      </AdminPageShell>
    );
  }

  return (
    <AdminPageShell maxWidth="5xl" className="space-y-6">
      <AdminBreadcrumb
        accent="indigo-violet"
        className=""
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Membership Plans', tone: 'violet' },
        ]}
      />
      <AdminPageHero
        tone="violet-fuchsia"
        className=""
        title="Membership Plans"
        description="Create, edit, and manage all membership plans in the system."
        badges={[
          { label: 'Membership', tone: 'violet', uppercase: true },
          { label: `${totalCount} plan${totalCount === 1 ? '' : 's'}`, tone: 'fuchsia' },
        ]}
        actions={
          <>
            <AdminBackButton href="/admin" label="Back to Admin" />
            <Button
              onClick={() => {
                setEditingPlan(null);
                setIsModalOpen(true);
              }}
              className="flex-shrink-0 h-14 flex items-center justify-center gap-3 px-6 rounded-xl bg-blue-100 hover:bg-blue-200 transition-all duration-300 hover:scale-105"
              title="Create Plan"
              aria-label="Create Plan"
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              </div>
              <span className="font-semibold text-blue-700">Create Plan</span>
            </Button>
          </>
        }
      />

      {/* Admin Navigation */}
      <AdminNavigation
        currentPage="membership-plans"
        contextLine="Membership plans for this tenant — prices, benefits, and public visibility."
      />

      <AdminViewSectionCard
        title="Tenant scope & quick tools"
        subtitle="Filter plans by tenant or generate sample test plans."
        tone={ADMIN_VIEW_TONES.sky}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
          </svg>
        }
      >
        <AdminTenantFilterField />
        <CreateTestPlansButton />
      </AdminViewSectionCard>

      <AdminViewSectionCard
        title="Membership plans catalog"
        subtitle={`${totalCount} total plan${totalCount === 1 ? '' : 's'}`}
        tone={ADMIN_VIEW_TONES.indigo}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
          </svg>
        }
      >
      {plans.length === 0 && totalCount === 0 ? (
        <div className="bg-white rounded-lg shadow-md p-12 text-center">
          <p className="font-body text-lg text-muted-foreground mb-6">No membership plans found.</p>
          <Button
            onClick={() => {
              setEditingPlan(null);
              setIsModalOpen(true);
            }}
            className="flex items-center justify-center gap-3 px-6 py-3 rounded-xl bg-blue-100 hover:bg-blue-200 transition-all duration-300 hover:scale-105 mx-auto"
            title="Create Your First Plan"
            aria-label="Create Your First Plan"
          >
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
              <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </div>
            <span className="font-semibold text-blue-700">Create Your First Plan</span>
          </Button>
        </div>
      ) : (
        <MembershipPlanList
          plans={plans}
          onEdit={handleEdit}
          onPlanUpdate={(updatedPlan) => {
            setPlans((prev) => prev.map((p) => (p.id === updatedPlan.id ? updatedPlan : p)));
          }}
          onPlanDelete={(deletedPlanId) => {
            setPlans((prev) => prev.filter((p) => p.id !== deletedPlanId));
            setTotalCount((prev) => Math.max(0, prev - 1));
          }}
        />
      )}

      {/* Pagination Controls - Always visible, matching admin page style */}
      <div className="mt-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
          {/* Previous Button */}
          <button
            onClick={handlePrevPage}
            disabled={currentPage === 0 || loading}
            className="w-full sm:w-auto justify-center px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md min-h-[44px]"
            title="Previous Page"
            aria-label="Previous Page"
            type="button"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
            </svg>
            <span>Previous</span>
          </button>

          {/* Page Info */}
          <div className="px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm text-center">
            <span className="text-sm font-bold text-blue-700">
              Page <span className="text-blue-600">{currentPage + 1}</span> of <span className="text-blue-600">{Math.ceil(totalCount / pageSize) || 1}</span>
            </span>
          </div>

          {/* Next Button */}
          <button
            onClick={handleNextPage}
            disabled={currentPage >= Math.ceil(totalCount / pageSize) - 1 || loading}
            className="w-full sm:w-auto justify-center px-5 py-2.5 bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold rounded-lg shadow-sm border-2 border-blue-400 hover:border-blue-500 disabled:bg-blue-100 disabled:border-blue-300 disabled:text-blue-500 disabled:cursor-not-allowed flex items-center gap-2 transition-all duration-300 hover:scale-105 hover:shadow-md min-h-[44px]"
            title="Next Page"
            aria-label="Next Page"
            type="button"
          >
            <span>Next</span>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>

        {/* Item Count Text */}
        <div className="text-center mt-3">
          {totalCount > 0 ? (
            <div className="inline-flex items-center px-4 py-2 bg-blue-50 border-2 border-blue-300 rounded-lg shadow-sm">
              <span className="text-sm text-gray-700">
                Showing <span className="font-bold text-blue-600">{totalCount > 0 ? currentPage * pageSize + 1 : 0}</span> to <span className="font-bold text-blue-600">{totalCount > 0 ? currentPage * pageSize + Math.min(pageSize, totalCount - currentPage * pageSize) : 0}</span> of <span className="font-bold text-blue-600">{totalCount}</span> plans
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
              <svg className="w-5 h-5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span className="text-sm font-medium text-orange-700">No plans found</span>
              <span className="text-sm text-orange-600">[No plans match your criteria]</span>
            </div>
          )}
        </div>
      </div>
      </AdminViewSectionCard>

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
            <h2 className="font-heading font-semibold text-2xl text-foreground mb-4">
              {editingPlan ? 'Edit Plan' : 'Create Plan'}
            </h2>
            {formError && (
              <div className="mb-4 p-3 text-sm text-red-800 bg-red-100 rounded-md">
                {formError}
              </div>
            )}
            <MembershipPlanForm
              plan={editingPlan}
              onSubmit={handleSubmit}
              onCancel={handleCloseModal}
              isLoading={isPending}
              existingPlans={plans}
            />
          </div>
        </div>
      )}
    </AdminPageShell>
  );
}

