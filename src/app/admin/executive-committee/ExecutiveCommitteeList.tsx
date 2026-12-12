'use client';

import React, { useState, useRef, useEffect } from 'react';
import type { ExecutiveCommitteeTeamMemberDTO } from '@/types/executiveCommitteeTeamMember';
import ReactDOM from 'react-dom';
import { MediaPreviewButton } from '@/components/admin/MediaPreview';
import AdminLabeledIconButton from '@/components/admin/AdminLabeledIconButton';
import AdminMobileCardList from '@/components/admin/AdminMobileCardList';

interface ExecutiveCommitteeListProps {
  members: ExecutiveCommitteeTeamMemberDTO[];
  onEdit: (member: ExecutiveCommitteeTeamMemberDTO) => void;
  onView: (member: ExecutiveCommitteeTeamMemberDTO) => void;
  onDelete: (member: ExecutiveCommitteeTeamMemberDTO) => void;
  onUpload: (member: ExecutiveCommitteeTeamMemberDTO) => void;
  page: number;
  pageSize: number;
  totalCount: number;
  onPageChange: (page: number) => void;
  isLoading?: boolean;
}

// DetailsTooltip component following the UI style guide
function MemberDetailsTooltip({ member, anchorRect, onClose }: {
  member: ExecutiveCommitteeTeamMemberDTO,
  anchorRect: DOMRect | null,
  onClose: () => void
}) {
  if (!anchorRect) return null;

  const tooltipWidth = 400;
  const spacing = 8;

  // Always show tooltip to the right of the anchor cell, never above the columns
  let top = anchorRect.top;
  let left = anchorRect.right + spacing;

  // Clamp position to stay within the viewport
  const estimatedHeight = 300; // Heuristic average height
  if (top + estimatedHeight > window.innerHeight) {
    top = window.innerHeight - estimatedHeight - spacing;
  }
  if (top < spacing) {
    top = spacing;
  }
  if (left + tooltipWidth > window.innerWidth) {
    left = window.innerWidth - tooltipWidth - spacing;
  }

  const style: React.CSSProperties = {
    position: 'fixed',
    top,
    left,
    zIndex: 9999,
    width: tooltipWidth,
    background: 'white',
    border: '1px solid #cbd5e1',
    borderRadius: 8,
    boxShadow: '0 4px 24px rgba(0,0,0,0.15)',
    padding: '16px',
    fontSize: '14px',
    maxHeight: '400px',
    overflowY: 'auto',
    transition: 'opacity 0.1s ease-in-out',
  };

  return ReactDOM.createPortal(
    <div style={style} tabIndex={-1} className="admin-tooltip">
      {/* Sticky, always-visible close button */}
      <div className="sticky top-0 right-0 z-10 bg-white flex justify-end">
        <button
          onClick={onClose}
          className="w-10 h-10 text-2xl bg-red-500 hover:bg-red-600 text-white rounded-full shadow-lg flex items-center justify-center transition-all"
          aria-label="Close tooltip"
        >
          &times;
        </button>
      </div>

      {/* Tooltip content */}
      <div className="space-y-4">
        <div className="border-b border-gray-200 pb-3">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            {member.firstName} {member.lastName}
          </h3>
          <div className="text-sm text-gray-600">
            <p><strong>Designation:</strong> {member.designation || 'Not specified'}</p>
            <p><strong>Title:</strong> {member.title || 'Not specified'}</p>
            <p><strong>Department:</strong> {member.department || 'Not specified'}</p>
          </div>
        </div>

        <div className="border-b border-gray-200 pb-3">
          <h4 className="font-medium text-gray-900 mb-2">Contact Information</h4>
          <div className="text-sm text-gray-600 space-y-1">
            <p><strong>Email:</strong> {member.email || 'Not provided'}</p>
            {member.linkedinUrl && (
              <p><strong>LinkedIn:</strong> <a href={member.linkedinUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-800">View Profile</a></p>
            )}
            {member.twitterUrl && (
              <p><strong>Twitter:</strong> <a href={member.twitterUrl} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:text-blue-600">View Profile</a></p>
            )}
            {member.websiteUrl && (
              <p><strong>Website:</strong> <a href={member.websiteUrl} target="_blank" rel="noopener noreferrer" className="text-gray-600 hover:text-gray-800">Visit Site</a></p>
            )}
          </div>
        </div>

        <div>
          <h4 className="font-medium text-gray-900 mb-2">Expertise & Details</h4>
          <div className="text-sm text-gray-600 space-y-1">
            <p><strong>Expertise:</strong> {
              member.expertise ? (
                Array.isArray(member.expertise) ?
                  member.expertise.join(', ') :
                  typeof member.expertise === 'string' ?
                    (member.expertise.startsWith('[') ?
                      JSON.parse(member.expertise).join(', ') :
                      member.expertise
                    ) :
                    'Not specified'
              ) : 'Not specified'
            }</p>
            <p><strong>Status:</strong> <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${member.isActive
              ? 'bg-green-100 text-green-800'
              : 'bg-red-100 text-red-800'
              }`}>
              {member.isActive ? 'Active' : 'Inactive'}
            </span></p>
            <p><strong>Priority Order:</strong> {member.priorityOrder || 'Not set'}</p>
            {member.bio && <p><strong>Bio:</strong> {member.bio}</p>}
            {member.joinDate && <p><strong>Join Date:</strong> {new Date(member.joinDate).toLocaleDateString()}</p>}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function ExecutiveCommitteeList({
  members,
  onEdit,
  onView,
  onDelete,
  onUpload,
  page,
  pageSize,
  totalCount,
  onPageChange,
  isLoading = false,
}: ExecutiveCommitteeListProps) {
  // Pagination: `members` is the current page from the server; `totalCount` from x-total-count
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const startItem = totalCount > 0 ? page * pageSize + 1 : 0;
  const endItem = totalCount > 0 ? Math.min((page + 1) * pageSize, totalCount) : 0;
  
  const handlePrevPage = () => {
    if (page > 0) {
      onPageChange(page - 1);
    }
  };
  
  const handleNextPage = () => {
    if (page < totalPages - 1) {
      onPageChange(page + 1);
    }
  };
  // Tooltip state management
  const [tooltipMember, setTooltipMember] = useState<ExecutiveCommitteeTeamMemberDTO | null>(null);
  const [tooltipAnchor, setTooltipAnchor] = useState<DOMRect | null>(null);
  const tooltipTimer = useRef<NodeJS.Timeout | null>(null);

  // Tooltip handlers
  const handleMouseEnter = (member: ExecutiveCommitteeTeamMemberDTO, e: React.MouseEvent) => {
    if (tooltipTimer.current) {
      clearTimeout(tooltipTimer.current);
    }
    setTooltipMember(member);
    setTooltipAnchor((e.currentTarget as HTMLElement).getBoundingClientRect());
  };

  const handleMouseLeave = () => {
    tooltipTimer.current = setTimeout(() => {
      setTooltipMember(null);
    }, 200);
  };

  const handleTooltipClose = () => {
    if (tooltipTimer.current) clearTimeout(tooltipTimer.current);
    setTooltipMember(null);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (tooltipTimer.current) clearTimeout(tooltipTimer.current);
    };
  }, []);

  if (totalCount === 0) {
    return (
      <div className="text-center py-12">
        <div className="text-gray-400 text-6xl mb-4">👥</div>
        <h3 className="text-lg font-medium text-gray-900 mb-2">No team members yet</h3>
        <p className="text-gray-500">Get started by adding your first executive committee member.</p>
      </div>
    );
  }

  if (members.length === 0) {
    return (
      <div className="text-center py-12 text-gray-600">
        {isLoading ? 'Loading…' : 'No rows on this page.'}
      </div>
    );
  }
  
  const renderMemberActions = (member: ExecutiveCommitteeTeamMemberDTO) => (
    <div className="flex flex-wrap items-center gap-2">
      {member.profileImageUrl && (
        <MediaPreviewButton
          item={{ url: member.profileImageUrl, title: `${member.firstName} ${member.lastName}`, contentType: 'image/*' }}
          variant="action"
          label="Preview photo"
          onOpen={handleMouseLeave}
        >
          <svg className="w-9 h-9" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </MediaPreviewButton>
      )}
      <AdminLabeledIconButton
        label="View"
        intent="view"
        size="sm"
        onClick={(e) => {
          e.stopPropagation();
          onView(member);
        }}
      />
      <AdminLabeledIconButton
        label="Edit"
        intent="edit"
        size="sm"
        onClick={(e) => {
          e.stopPropagation();
          onEdit(member);
        }}
      />
      <AdminLabeledIconButton
        label="Delete"
        intent="delete"
        size="sm"
        onClick={(e) => {
          e.stopPropagation();
          onDelete(member);
        }}
      />
      <AdminLabeledIconButton
        label="Upload"
        intent="upload"
        size="sm"
        onClick={(e) => {
          e.stopPropagation();
          onUpload(member);
        }}
      />
    </div>
  );

  return (
    <div className="bg-white shadow-sm rounded-lg overflow-hidden my-6">
      {/* Tooltip note for users */}
      <div className="bg-blue-50 border-b border-blue-200 px-4 sm:px-6 py-3 hidden md:block">
        <p className="text-sm text-blue-700">
          💡 <strong>Tip:</strong> Hover over the Member or Title & Department columns to see detailed information in a tooltip.
        </p>
      </div>

      <AdminMobileCardList>
        {members.map((member) => (
          <article
            key={member.id}
            className="rounded-xl border-2 border-amber-200 bg-white shadow-sm p-4"
          >
            <div className="flex items-start gap-3 mb-3">
              <div className="flex-shrink-0 h-12 w-12">
                {member.profileImageUrl ? (
                  <img
                    className="h-12 w-12 rounded-full object-cover"
                    src={member.profileImageUrl}
                    alt={`${member.firstName} ${member.lastName}`}
                  />
                ) : (
                  <div className="h-12 w-12 rounded-full bg-teal-100 flex items-center justify-center">
                    <span className="text-teal-600 font-semibold text-sm">
                      {member.firstName.charAt(0)}{member.lastName.charAt(0)}
                    </span>
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-gray-900 break-words">
                  {member.firstName} {member.lastName}
                </h3>
                <p className="text-sm text-gray-500">{member.designation || 'No designation'}</p>
              </div>
              <span
                className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full shrink-0 ${
                  member.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                }`}
              >
                {member.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
            <dl className="grid grid-cols-2 gap-2 text-sm text-gray-700 mb-3">
              <div>
                <dt className="text-xs font-semibold text-amber-800 uppercase">Title</dt>
                <dd>{member.title || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-amber-800 uppercase">Department</dt>
                <dd>{member.department || '—'}</dd>
              </div>
            </dl>
            {renderMemberActions(member)}
          </article>
        ))}
      </AdminMobileCardList>

      <div className="hidden md:block overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-3 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Member
              </th>
              <th className="px-2 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Title & Department
              </th>
              <th className="px-3 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {members.map((member) => (
              <tr key={member.id} className="hover:bg-gray-50">
                <td
                  className="px-3 py-3 whitespace-nowrap cursor-pointer"
                  onMouseEnter={(e) => handleMouseEnter(member, e)}
                  onMouseLeave={handleMouseLeave}
                >
                  <div className="flex items-center">
                    <div className="flex-shrink-0 h-10 w-10">
                      {member.profileImageUrl ? (
                        <img
                          className="h-10 w-10 rounded-full object-cover"
                          src={member.profileImageUrl}
                          alt={`${member.firstName} ${member.lastName}`}
                        />
                      ) : (
                        <div className="h-10 w-10 rounded-full bg-teal-100 flex items-center justify-center">
                          <span className="text-teal-600 font-semibold text-sm">
                            {member.firstName.charAt(0)}{member.lastName.charAt(0)}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="ml-3">
                      <div className="text-sm font-medium text-gray-900">
                        {member.firstName} {member.lastName}
                      </div>
                      <div className="text-sm text-gray-500">
                        {member.designation || 'No designation'}
                      </div>
                    </div>
                  </div>
                </td>
                <td
                  className="px-2 py-3 whitespace-nowrap cursor-pointer"
                  onMouseEnter={(e) => handleMouseEnter(member, e)}
                  onMouseLeave={handleMouseLeave}
                >
                  <div className="text-sm text-gray-900">{member.title}</div>
                  <div className="text-sm text-gray-500">{member.department || 'No department'}</div>
                </td>
                <td className="px-3 py-3 whitespace-nowrap text-right text-sm font-medium">
                  <div className="flex items-center justify-end gap-2">
                    {renderMemberActions(member)}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls - Always visible, matching admin page style */}
      <div className="mt-8 px-4 sm:px-6 pb-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
          {/* Previous Button */}
          <button
            onClick={handlePrevPage}
            disabled={page === 0 || isLoading}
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
              Page <span className="text-blue-600">{page + 1}</span> of <span className="text-blue-600">{totalPages}</span>
            </span>
          </div>

          {/* Next Button */}
          <button
            onClick={handleNextPage}
            disabled={page >= totalPages - 1 || isLoading}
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
                Showing <span className="font-bold text-blue-600">{startItem}</span> to <span className="font-bold text-blue-600">{endItem}</span> of <span className="font-bold text-blue-600">{totalCount}</span> members
              </span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange-50 border-2 border-orange-300 rounded-lg shadow-sm">
              <svg className="w-5 h-5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span className="text-sm font-medium text-orange-700">No members found</span>
              <span className="text-sm text-orange-600">[No members match your criteria]</span>
            </div>
          )}
        </div>
      </div>

      {/* Tooltip */}
      {tooltipMember && (
        <MemberDetailsTooltip
          member={tooltipMember}
          anchorRect={tooltipAnchor}
          onClose={handleTooltipClose}
        />
      )}
    </div>
  );
}
