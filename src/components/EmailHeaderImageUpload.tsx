'use client';

import { stageLargeFilesInFormData } from '@/lib/media/directMediaUpload';
import React, { useState, useRef, useEffect } from 'react';
import { FaUpload, FaImage, FaTimes, FaSpinner, FaCheck, FaEnvelope } from 'react-icons/fa';
import ErrorDialog from './ErrorDialog';
import { IMAGE_MAX_BYTES, IMAGE_MAX_LABEL } from '@/lib/media/uploadLimits';
import { AdminImageCardMeta } from '@/components/admin/AdminImagePreviewCard';

interface EmailHeaderImageUploadProps {
  eventId: number;
  currentImageUrl?: string;
  onImageUploaded: (imageUrl: string) => void;
  onError: (error: string) => void;
  disabled?: boolean;
  className?: string;
}

export default function EmailHeaderImageUpload({
  eventId,
  currentImageUrl,
  onImageUploaded,
  onError,
  disabled = false,
  className = ''
}: EmailHeaderImageUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [errorDialog, setErrorDialog] = useState<{ isOpen: boolean; title: string; message: string }>({
    isOpen: false,
    title: '',
    message: ''
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-hide success message after 3 seconds
  useEffect(() => {
    if (showSuccess) {
      const timer = setTimeout(() => {
        setShowSuccess(false);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [showSuccess]);

  const handleFileSelect = async (file: File) => {
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      const errorMessage = 'Unsupported file type. Please upload a JPEG, PNG, or GIF image.';
      setErrorDialog({
        isOpen: true,
        title: 'Invalid File Type',
        message: errorMessage
      });
      onError(errorMessage);
      return;
    }

    // Validate file size (canonical image max, see uploadLimits.ts)
    if (file.size > IMAGE_MAX_BYTES) {
      const errorMessage = `File size is too large. Please upload an image smaller than ${IMAGE_MAX_LABEL}.`;
      setErrorDialog({
        isOpen: true,
        title: 'File Too Large',
        message: errorMessage
      });
      onError(errorMessage);
      return;
    }

    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append('file', file);

      // Build API URL for email header image upload
      const apiUrl = `/api/proxy/event-medias/upload/email-header-image?eventId=${eventId}&title=Email Header Image&description=Email header image for ticket confirmation emails&isPublic=true`;

      console.log('📧 EmailHeaderImageUpload: Uploading to URL:', apiUrl);
      console.log('📧 EmailHeaderImageUpload: Event ID:', eventId);

      const response = await fetch(apiUrl, {
        method: 'POST',
        body: await stageLargeFilesInFormData(formData),
      });

      console.log('📧 EmailHeaderImageUpload: Response status:', response.status);

      if (!response.ok) {
        let errorMessage = 'Failed to upload email header image';
        let errorDetails = '';

        // Read response body as text first (can always read as text)
        try {
          const responseText = await response.text();

          // Try to parse as JSON if it looks like JSON
          if (responseText.trim().startsWith('{') || responseText.trim().startsWith('[')) {
            try {
              const errorData = JSON.parse(responseText);
              // Handle different error formats from backend
              if (errorData.error) {
                errorMessage = errorData.error;
              }
              if (errorData.details) {
                errorDetails = errorData.details;
              }
              if (errorData.message) {
                errorMessage = errorData.message;
              }
            } catch {
              // If JSON parsing fails, use the text as-is
              if (responseText.trim()) {
                errorMessage = responseText.trim();
              }
            }
          } else {
            // Not JSON, use text directly
            if (responseText.trim()) {
              errorMessage = responseText.trim();
            }
          }
        } catch (parseError) {
          // If reading response fails, use default error message
          console.error('Failed to read error response:', parseError);
        }

        // Create user-friendly error message
        const userFriendlyMessage = formatErrorMessage(errorMessage, errorDetails, response.status);

        console.error('📧 EmailHeaderImageUpload: Upload failed:', errorMessage);

        // Show error dialog
        setErrorDialog({
          isOpen: true,
          title: 'Upload Failed',
          message: userFriendlyMessage
        });

        // Also call onError callback for backward compatibility
        onError(userFriendlyMessage);

        return;
      }

      const result = await response.json();
      const imageUrl = result.fileUrl || result.url || result.imageUrl;

      if (!imageUrl) {
        throw new Error('Upload succeeded but no image URL returned');
      }

      console.log('📧 EmailHeaderImageUpload: Upload success, image URL:', imageUrl);
      onImageUploaded(imageUrl);

      // Show success message
      setShowSuccess(true);
    } catch (error: any) {
      console.error('Email header image upload error:', error);
      const errorMessage = error.message || 'Failed to upload email header image';
      const userFriendlyMessage = formatErrorMessage(errorMessage, '', 0);

      // Show error dialog
      setErrorDialog({
        isOpen: true,
        title: 'Upload Failed',
        message: userFriendlyMessage
      });

      // Also call onError callback for backward compatibility
      onError(userFriendlyMessage);
    } finally {
      setIsUploading(false);
    }
  };

  // Helper function to format error messages in a user-friendly way
  const formatErrorMessage = (error: string, details: string, statusCode: number): string => {
    // Handle common HTTP status codes
    if (statusCode === 400) {
      return 'Invalid request. Please check that the file is a valid image and try again.';
    }
    if (statusCode === 401) {
      return 'Authentication failed. Please refresh the page and try again.';
    }
    if (statusCode === 403) {
      return 'You do not have permission to upload images. Please contact an administrator.';
    }
    if (statusCode === 413) {
      return `File size is too large. Please upload an image smaller than ${IMAGE_MAX_LABEL}.`;
    }
    if (statusCode === 415) {
      return 'Unsupported file type. Please upload a JPEG, PNG, or GIF image.';
    }
    if (statusCode === 500) {
      return 'Server error occurred. Please try again later or contact support if the problem persists.';
    }

    // Try to extract user-friendly messages from error strings
    const lowerError = error.toLowerCase();
    if (lowerError.includes('file size') || lowerError.includes('too large')) {
      return `File size is too large. Please upload an image smaller than ${IMAGE_MAX_LABEL}.`;
    }
    if (lowerError.includes('file type') || lowerError.includes('unsupported') || lowerError.includes('invalid format')) {
      return 'Unsupported file type. Please upload a JPEG, PNG, or GIF image.';
    }
    if (lowerError.includes('permission') || lowerError.includes('unauthorized') || lowerError.includes('forbidden')) {
      return 'You do not have permission to upload images. Please contact an administrator.';
    }
    if (lowerError.includes('network') || lowerError.includes('fetch') || lowerError.includes('connection')) {
      return 'Network error occurred. Please check your internet connection and try again.';
    }

    // If we have details, include them
    if (details) {
      return `${error}\n\nDetails: ${details}`;
    }

    // Return the error message as-is if we can't format it
    return error || 'An unexpected error occurred. Please try again.';
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);

    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
  };

  const handleClick = () => {
    if (!disabled && !isUploading) {
      fileInputRef.current?.click();
    }
  };

  return (
    <>
      <ErrorDialog
        isOpen={errorDialog.isOpen}
        onClose={() => setErrorDialog({ isOpen: false, title: '', message: '' })}
        title={errorDialog.title}
        message={errorDialog.message}
      />

      <div className={`relative ${className}`}>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileInputChange}
          className="hidden"
          disabled={disabled || isUploading}
        />

      <div
        onClick={handleClick}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={`
          relative border-2 border-dashed rounded-lg p-6 cursor-pointer transition-all
          ${showSuccess ? 'border-green-500 bg-green-50' :
            dragActive ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-gray-400'}
          ${disabled || isUploading ? 'opacity-50 cursor-not-allowed' : 'hover:bg-gray-50'}
        `}
      >
        {isUploading ? (
          <div className="flex flex-col items-center justify-center text-gray-500">
            <FaSpinner className="animate-spin text-2xl mb-2" />
            <p className="text-sm">Uploading email header image...</p>
          </div>
        ) : showSuccess ? (
          <div className="flex flex-col items-center justify-center text-green-600">
            <FaCheck className="text-2xl mb-2" />
            <p className="text-sm font-medium">Upload successful!</p>
            <p className="text-xs text-gray-500">Email header image updated</p>
          </div>
        ) : currentImageUrl ? (
          <div className="flex flex-col items-center w-full max-w-md mx-auto">
            <div className="w-full rounded-xl border-2 border-slate-200 overflow-hidden bg-white shadow-sm mb-3">
              <div className="bg-slate-100 p-3 flex justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={currentImageUrl}
                  alt="Email header preview"
                  className="w-full h-auto object-contain"
                  style={{ maxHeight: '200px' }}
                />
              </div>
              <AdminImageCardMeta
                title="Email header"
                href={currentImageUrl}
                openLabel="Open image"
                meta={
                  <span className="inline-flex items-center gap-1.5">
                    <FaEnvelope className="text-indigo-500 flex-shrink-0" aria-hidden="true" />
                    Click to change or drag and drop a new image
                  </span>
                }
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center text-gray-500">
            <FaEnvelope className="text-4xl mb-3 text-blue-500" />
            <p className="text-sm font-medium mb-1">Upload Email Header Image</p>
            <p className="text-xs text-gray-400 mb-2">This image will be used in ticket confirmation emails</p>
            <p className="text-xs text-gray-400">Click to upload or drag and drop</p>
            <p className="text-xs text-gray-400 mt-1">(JPEG, PNG, GIF - Max {IMAGE_MAX_LABEL})</p>
          </div>
        )}
      </div>
      </div>
    </>
  );
}


