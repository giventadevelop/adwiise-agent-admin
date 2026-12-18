'use client';

import AdminRecordTenantLabel from '@/components/admin/AdminRecordTenantLabel';
import AdminMobileCardList from '@/components/admin/AdminMobileCardList';
import AdminPageShell from '@/components/admin/AdminPageShell';
import EventSectionTiles from '@/components/admin/EventSectionTiles';
import AdminBreadcrumb from '@/components/admin/AdminBreadcrumb';
import AdminPageHero from '@/components/admin/AdminPageHero';
import AdminBackButton from '@/components/admin/AdminBackButton';
import AdminLabeledIconButton from '@/components/admin/AdminLabeledIconButton';
import { AdminViewSectionCard, ADMIN_VIEW_TONES } from '@/components/admin/AdminViewSectionCard';
import React, { useState, useTransition } from 'react';
import type { DiscountCodeDTO, EventDetailsDTO } from '@/types';
import Link from 'next/link';
import { FaPhotoVideo, FaTicketAlt, FaTags, FaPlus, FaEdit, FaTrashAlt, FaSave, FaBan, FaTimes, FaHome, FaUsers, FaCalendarAlt, FaPercent } from 'react-icons/fa';
import { Modal } from '@/components/Modal';
import { deleteDiscountCodeServer, patchDiscountCodeServer, createDiscountCodeServer } from './ApiServerActions';

interface DiscountCodeListClientProps {
  eventId: string;
  initialDiscountCodes: DiscountCodeDTO[];
  eventDetails: EventDetailsDTO | null;
}

export default function DiscountCodeListClient({
  eventId,
  initialDiscountCodes,
  eventDetails,
}: DiscountCodeListClientProps) {
  const [discountCodes, setDiscountCodes] = useState<DiscountCodeDTO[]>(initialDiscountCodes);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCode, setEditingCode] = useState<DiscountCodeDTO | null>(null);
  const [deletingCode, setDeletingCode] = useState<DiscountCodeDTO | null>(null);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleAddNewClick = () => {
    setEditingCode(null);
    setError(null);
    setSuccessMessage(null);
    setIsModalOpen(true);
  };

  const handleEditClick = (code: DiscountCodeDTO) => {
    setEditingCode(code);
    setError(null);
    setSuccessMessage(null);
    setIsModalOpen(true);
  };

  const handleDeleteClick = (code: DiscountCodeDTO) => {
    setError(null);
    setDeletingCode(code);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingCode(null);
    setError(null);
  };

  const confirmDelete = () => {
    if (!deletingCode || typeof deletingCode.id !== 'number') return;

    const idToDelete = deletingCode.id;

    startTransition(async () => {
      try {
        setError(null);
        await deleteDiscountCodeServer(idToDelete);
        setDiscountCodes(prev => prev.filter(c => c.id !== idToDelete));
        setDeletingCode(null);
      } catch (err: any) {
        setError(err.message || 'Failed to delete discount code.');
      }
    });
  };

  const handleSave = (formData: Partial<DiscountCodeDTO>) => {
    startTransition(async () => {
      try {
        setError(null);
        setSuccessMessage(null);
        let updatedCode;
        if (editingCode) {
          // PATCH update via server action
          const payload = {
            ...formData,
            eventId: parseInt(eventId, 10),
            createdAt: editingCode.createdAt, // preserve original
          };
          updatedCode = await patchDiscountCodeServer(editingCode.id!, payload);
          setSuccessMessage(`Discount code "${updatedCode.code}" updated successfully!`);
        } else {
          // CREATE via server action (not direct fetch!)
          // Ensure all required fields are present for the DTO
          const payload = {
            code: formData.code ?? '',
            discountType: formData.discountType ?? '',
            discountValue: formData.discountValue ?? 0,
            eventId: parseInt(eventId, 10),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            // Optional fields
            description: formData.description,
            maxUses: formData.maxUses,
            usesCount: formData.usesCount,
            isActive: formData.isActive,
          };
          updatedCode = await createDiscountCodeServer(payload, eventId);
          setSuccessMessage(`Discount code "${updatedCode.code}" created successfully!`);
        }

        setDiscountCodes(prev => {
          if (editingCode) {
            return prev.map(c => c.id === updatedCode.id ? updatedCode : c);
          }
          return [...prev, updatedCode];
        });

        handleCloseModal();

        // Clear success message after 3 seconds
        setTimeout(() => setSuccessMessage(null), 3000);
      } catch (err: any) {
        console.error("Save operation failed:", err);
        setError(err.message || "An unexpected error occurred.");
      }
    });
  };

  return (
    <AdminPageShell maxWidth="5xl" className="space-y-6">
      <AdminRecordTenantLabel />
      <AdminBreadcrumb
        accent="rose-amber"
        className="mb-0"
        items={[
          { label: 'Admin Dashboard', href: '/admin' },
          { label: 'Event Analytics', href: '/admin/events-analytics', tone: 'sky' },
          { label: eventDetails?.title || `Event #${eventId}`, href: `/admin/events/${eventId}/edit`, tone: 'violet' },
          { label: 'Discount Codes', tone: 'fuchsia' },
        ]}
      />

      <AdminPageHero
        tone="violet-fuchsia"
        className="mb-0"
        badges={[
          { label: 'Promotions', tone: 'fuchsia', uppercase: true },
          { label: `${discountCodes.length} Code${discountCodes.length === 1 ? '' : 's'}`, tone: 'violet' },
        ]}
        title="Discount Codes"
        description={eventDetails?.title ? `Manage promotional discount codes for ${eventDetails.title}` : 'Manage discount codes for this event'}
        actions={
          <>
            <AdminBackButton href={`/admin/events/${eventId}/edit`} label="Back to Event" />
            <AdminLabeledIconButton
              label="Add Discount Code"
              intent="create"
              onClick={handleAddNewClick}
            />
          </>
        }
      />

      {/* Concise Event Summary */}
      {eventDetails && (
        <AdminViewSectionCard
          title="Event Summary"
          subtitle={`Event ID: ${eventDetails.id}`}
          tone={ADMIN_VIEW_TONES.sky}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-sm text-gray-700">
            <div><span className="font-semibold text-gray-600">Event ID:</span> {eventDetails.id}</div>
            <div className="sm:col-span-2"><span className="font-semibold text-gray-600">Title:</span> {eventDetails.title}</div>
            <div><span className="font-semibold text-gray-600">Start Date:</span> {eventDetails.startDate}</div>
            <div><span className="font-semibold text-gray-600">End Date:</span> {eventDetails.endDate || eventDetails.startDate}</div>
            <div><span className="font-semibold text-gray-600">Time:</span> {eventDetails.startTime} {eventDetails.endTime ? `- ${eventDetails.endTime}` : ''}</div>
          </div>
        </AdminViewSectionCard>
      )}
      <EventSectionTiles eventId={eventId} current="discounts" showTickets showDiscounts />

      <AdminViewSectionCard
        title="Discount Codes List"
        subtitle={`${discountCodes.length} configured discount code${discountCodes.length === 1 ? '' : 's'}`}
        tone={ADMIN_VIEW_TONES.fuchsia}
        icon={
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
          </svg>
        }
      >

        {/* Success Message */}
        {successMessage && (
          <div className="mb-4 bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-md">
            <div className="flex items-center">
              <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
              {successMessage}
            </div>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="mb-4 bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-md">
            <div className="flex items-center">
              <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              {error}
            </div>
          </div>
        )}

        <AdminMobileCardList>
          {discountCodes.length > 0 ? discountCodes.map((code) => (
            <article key={code.id} className="rounded-xl border-2 border-indigo-200 bg-white shadow-sm p-4">
              <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-bold text-gray-900 break-words">{code.code}</h3>
                  {code.description ? <p className="text-sm text-gray-500 break-words">{code.description}</p> : null}
                </div>
                <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full shrink-0 ${code.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                  {code.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
              <dl className="grid grid-cols-2 gap-2 text-sm text-gray-700 mb-4">
                <div>
                  <dt className="text-xs font-semibold text-indigo-800 uppercase">Type</dt>
                  <dd>{code.discountType}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-indigo-800 uppercase">Value</dt>
                  <dd>{code.discountValue}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-indigo-800 uppercase">Uses</dt>
                  <dd>{code.usesCount} / {code.maxUses || '∞'}</dd>
                </div>
              </dl>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => handleEditClick(code)} className="text-indigo-600 hover:text-indigo-900 inline-flex items-center gap-1 min-h-11 px-3" type="button" title="Edit" aria-label="Edit">
                  <FaEdit className="w-5 h-5" /> Edit
                </button>
                <button onClick={() => handleDeleteClick(code)} className="text-red-600 hover:text-red-900 inline-flex items-center gap-1 min-h-11 px-3" type="button" title="Delete" aria-label="Delete">
                  <FaTrashAlt className="w-5 h-5" /> Delete
                </button>
              </div>
            </article>
          )) : (
            <div className="rounded-xl border-2 border-orange-300 bg-orange-50 p-4 text-center text-orange-700 text-sm">
              No discount codes found for this event.
            </div>
          )}
        </AdminMobileCardList>

        <div className="hidden md:block overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Code</th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Value</th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Uses</th>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Active</th>
                <th scope="col" className="relative px-6 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {discountCodes.map((code) => (
                <tr key={code.id}>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">{code.code}</div>
                    <div className="text-sm text-gray-500">{code.description}</div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{code.discountType}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{code.discountValue}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{code.usesCount} / {code.maxUses || '∞'}</td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${code.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                      {code.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button onClick={() => handleEditClick(code)} className="text-indigo-600 hover:text-indigo-900 mr-4"><FaEdit className="w-5 h-5" /></button>
                    <button onClick={() => handleDeleteClick(code)} className="text-red-600 hover:text-red-900"><FaTrashAlt className="w-5 h-5" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AdminViewSectionCard>

      <DiscountCodeModal
        open={isModalOpen}
        onClose={handleCloseModal}
        onSave={handleSave}
        code={editingCode}
        isPending={isPending}
        error={error}
      />

      {deletingCode && (
        <Modal open={!!deletingCode} onClose={() => setDeletingCode(null)} title="Confirm Deletion">
          <div className="text-center">
            <p className="text-lg">
              Are you sure you want to delete the discount code: <strong>{deletingCode.code}</strong>?
            </p>
            <p className="text-sm text-gray-500 mt-2">This action cannot be undone.</p>
            {error && <div className="mt-4 text-red-600 bg-red-100 p-3 rounded-md">{error}</div>}
            <div className="mt-6 flex justify-center gap-4">
              <button
                onClick={() => setDeletingCode(null)}
                className="bg-teal-100 hover:bg-teal-200 text-teal-800 px-4 py-2 rounded-md flex items-center gap-2"
                disabled={isPending}
              >
                <FaTimes /> Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-md flex items-center gap-2"
                disabled={isPending}
              >
                <FaTrashAlt /> {isPending ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </AdminPageShell>
  );
}

function DiscountCodeModal({ open, onClose, onSave, code, isPending, error }: {
  open: boolean,
  onClose: () => void,
  onSave: (code: Partial<DiscountCodeDTO>) => void,
  code: DiscountCodeDTO | null,
  isPending: boolean,
  error: string | null
}) {
  const [formData, setFormData] = useState<Partial<DiscountCodeDTO>>({});

  React.useEffect(() => {
    if (code) {
      // Edit mode - populate with existing data
      setFormData({
        code: code.code || '',
        description: code.description || '',
        discountType: code.discountType || 'PERCENTAGE',
        discountValue: code.discountValue || 0,
        maxUses: code.maxUses || 100,
        isActive: code.isActive !== undefined ? code.isActive : true,
      });
    } else {
      // Add new mode - set clean defaults
      setFormData({
        code: '',
        description: '',
        discountType: 'PERCENTAGE',
        discountValue: 10,
        maxUses: 100,
        isActive: true,
      });
    }
  }, [code]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;

    let processedValue: string | number | boolean = value;

    if (type === 'checkbox') {
      processedValue = (e.target as HTMLInputElement).checked;
    } else if (type === 'number') {
      processedValue = value === '' ? 0 : parseFloat(value);
    }

    setFormData(prev => ({
      ...prev,
      [name]: processedValue
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  const generateRandomCode = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 8; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setFormData(prev => ({ ...prev, code: result }));
  };

  return (
    <Modal open={open} onClose={onClose} title={code ? 'Edit Discount Code' : 'Add New Discount Code'}>
      <form onSubmit={handleSubmit} className="space-y-6">
        {error && <div className="text-red-600 bg-red-100 p-3 rounded-md">{error}</div>}

        {/* Code Section */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label htmlFor="code" className="block text-sm font-medium text-gray-700 mb-1">
              Discount Code *
            </label>
            <input
              type="text"
              name="code"
              id="code"
              value={formData.code || ''}
              onChange={handleChange}
              className="block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
              placeholder="e.g., SUMMER2024"
              required
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={generateRandomCode}
              className="w-full bg-indigo-100 hover:bg-indigo-200 text-indigo-700 font-semibold py-2 px-3 rounded-md text-sm transition-colors"
            >
              Generate Code
            </button>
          </div>
        </div>

        {/* Description */}
        <div>
          <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">
            Description
          </label>
          <input
            type="text"
            name="description"
            id="description"
            value={formData.description || ''}
            onChange={handleChange}
            className="block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
            placeholder="e.g., Summer sale discount"
          />
        </div>

        {/* Discount Type and Value */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="discountType" className="block text-sm font-medium text-gray-700 mb-1">
              Discount Type *
            </label>
            <select
              name="discountType"
              id="discountType"
              value={formData.discountType || 'PERCENTAGE'}
              onChange={handleChange}
              className="block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
            >
              <option value="PERCENTAGE">Percentage (%)</option>
              <option value="FIXED_AMOUNT">Fixed Amount ($)</option>
            </select>
          </div>
          <div>
            <label htmlFor="discountValue" className="block text-sm font-medium text-gray-700 mb-1">
              Discount Value *
            </label>
            <div className="relative">
              <input
                type="number"
                name="discountValue"
                id="discountValue"
                value={formData.discountValue || 0}
                onChange={handleChange}
                className="block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
                min="0"
                max={formData.discountType === 'PERCENTAGE' ? 100 : 9999}
                step={formData.discountType === 'PERCENTAGE' ? 1 : 0.01}
                required
              />
              <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                <span className="text-gray-500 sm:text-sm">
                  {formData.discountType === 'PERCENTAGE' ? '%' : '$'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Max Uses */}
        <div>
          <label htmlFor="maxUses" className="block text-sm font-medium text-gray-700 mb-1">
            Maximum Uses
          </label>
          <input
            type="number"
            name="maxUses"
            id="maxUses"
            value={formData.maxUses || 100}
            onChange={handleChange}
            className="block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
            min="1"
            placeholder="Leave empty for unlimited"
          />
          <p className="mt-1 text-xs text-gray-500">Leave empty or set to 0 for unlimited uses</p>
        </div>

        {/* Active Status */}
        <div className="flex items-center">
          <input
            type="checkbox"
            name="isActive"
            id="isActive"
            className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            checked={!!formData.isActive}
            onChange={handleChange}
          />
          <label htmlFor="isActive" className="ml-2 block text-sm text-gray-900">
            Active (Available for use)
          </label>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="bg-blue-100 hover:bg-blue-200 text-blue-700 font-semibold py-2 px-4 rounded-md flex items-center gap-2 transition-colors disabled:opacity-50"
          >
            <FaBan /> Cancel
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-md flex items-center gap-2 transition-colors disabled:opacity-50"
          >
            {isPending ? 'Saving...' : 'Save'} <FaSave />
          </button>
        </div>
      </form>
    </Modal>
  );
}