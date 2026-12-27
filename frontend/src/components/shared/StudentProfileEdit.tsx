import React, { useState } from 'react';
import { Camera, Lock, Save, X, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { studentSelfService } from '../../services/studentSelfService.service';
import type { EditableProfilePayload } from '../../services/studentSelfService.service';
import type { StudentProfileData } from '../../services/students.service';
import { Button } from '../ui/Button';
import { formatDateTime, formatDisplayDate, formatPercentage } from '../../utils/formatters';

interface StudentProfileEditProps {
  profile: StudentProfileData;
  onSaved: () => void;
  onCancel: () => void;
  onRequestCorrection: () => void;
}

const BLOOD_GROUPS = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const StudentProfileEdit: React.FC<StudentProfileEditProps> = ({
  profile,
  onSaved,
  onCancel,
  onRequestCorrection,
}) => {
  const [form, setForm] = useState<EditableProfilePayload>({
    email: profile.email || '',
    phoneNumber: profile.phoneNumber || '',
    fatherName: profile.fatherName || '',
    motherName: profile.motherName || '',
    parentPhone: profile.parentPhone || '',
    address: profile.address || '',
    emergencyContact: profile.emergencyContact || '',
    bloodGroup: profile.bloodGroup || '',
    nationality: profile.nationality || '',
  });
  const [photoPreview, setPhotoPreview] = useState<string | null>(profile.photoUrl || null);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Please upload a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Image must be smaller than 2 MB.');
      return;
    }
    try {
      setIsUploadingPhoto(true);
      const res = await studentSelfService.uploadPhoto(file);
      setPhotoPreview(res.photoUrl);
      toast.success('Profile photograph updated!');
      onSaved();
    } catch (err: any) {
      toast.error(err.message || 'Failed to upload photo.');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      setIsSaving(true);
      const res = await studentSelfService.updateProfile(form);
      if (res.updatedFieldsCount > 0) {
        toast.success(`Updated ${res.updatedFieldsCount} field(s) successfully.`);
      } else {
        toast.success('No changes detected.');
      }
      onSaved();
    } catch (err: any) {
      const msg = err.message || 'Failed to save changes.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const setField = (key: keyof EditableProfilePayload, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const initials = (profile.name || 'ST').slice(0, 2).toUpperCase();

  return (
    <form onSubmit={handleSubmit} className="space-y-6 text-left">
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Photo & Last Updated */}
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {photoPreview ? (
            <img
              src={photoPreview}
              alt={profile.name}
              className="w-16 h-16 rounded-2xl object-cover border border-slate-200 dark:border-slate-700"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-primary-500/10 text-primary-600 dark:text-primary-400 border border-primary-500/20 flex items-center justify-center font-bold text-xl">
              {initials}
            </div>
          )}
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">{profile.name}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Last updated: {formatDateTime(profile.profileUpdatedAt || profile.updatedAt)}
            </p>
          </div>
        </div>
        <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
          <Camera className="w-4 h-4" />
          {isUploadingPhoto ? 'Uploading...' : 'Change Photo'}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            disabled={isUploadingPhoto}
            onChange={handlePhotoChange}
          />
        </label>
      </div>

      {/* Editable Personal Information */}
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4">
        <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Editable Personal Information
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Changes save immediately after validation and are recorded in your profile audit history.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
              Personal Email Address
            </label>
            <input
              type="email"
              value={form.email || ''}
              onChange={(e) => setField('email', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-primary-500"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
              Mobile Number
            </label>
            <input
              type="tel"
              value={form.phoneNumber || ''}
              onChange={(e) => setField('phoneNumber', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-primary-500"
              placeholder="10-digit mobile number"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
              Father&apos;s Name
            </label>
            <input
              type="text"
              value={form.fatherName || ''}
              onChange={(e) => setField('fatherName', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-primary-500"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
              Mother&apos;s Name
            </label>
            <input
              type="text"
              value={form.motherName || ''}
              onChange={(e) => setField('motherName', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-primary-500"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
              Parent / Guardian Phone
            </label>
            <input
              type="tel"
              value={form.parentPhone || ''}
              onChange={(e) => setField('parentPhone', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-primary-500"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
              Emergency Contact Number
            </label>
            <input
              type="tel"
              value={form.emergencyContact || ''}
              onChange={(e) => setField('emergencyContact', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-primary-500"
            />
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
              Blood Group
            </label>
            <select
              value={form.bloodGroup || ''}
              onChange={(e) => setField('bloodGroup', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-primary-500"
            >
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg || 'none'} value={bg}>
                  {bg || 'Select blood group'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
              Nationality
            </label>
            <input
              type="text"
              value={form.nationality || ''}
              onChange={(e) => setField('nationality', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-primary-500"
              placeholder="e.g., Indian"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 mb-1">
              Residential Address
            </label>
            <textarea
              rows={3}
              value={form.address || ''}
              onChange={(e) => setField('address', e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-primary-500"
              placeholder="House no., street, city, state, PIN code"
            />
          </div>
        </div>
      </div>

      {/* Read-Only Official Information */}
      <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-slate-400" /> Official Academic Information (Read-Only)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              These verified records require administrator approval to change.
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onRequestCorrection}>
            <ShieldCheck className="w-3.5 h-3.5 mr-1.5" /> Request Correction
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {[
            ['Hall Ticket Number', profile.hallTicketNumber],
            ['Official Full Name', profile.name],
            ['Date of Birth', formatDisplayDate(profile.dateOfBirth)],
            ['Gender', profile.gender],
            ['Department', profile.departmentName || profile.departmentCode],
            ['Branch', profile.branch],
            ['Program', profile.programName || profile.programCode],
            ['Batch', profile.batchName],
            ['Section', profile.sectionName],
            ['Admission Year', profile.admissionYear || profile.batchStartYear],
            ['Admission Number', profile.admissionNumber],
            ['SSC Percentage', formatPercentage(profile.sscPercentage)],
            ['Inter / Diploma %', formatPercentage(profile.interPercentage)],
          ].map(([label, val]) => (
            <div key={String(label)} className="p-3 rounded-xl bg-white dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
              <p className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">{label}</p>
              <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                {val ? String(val) : 'Not Available'}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center justify-end gap-3">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSaving}>
          <X className="w-4 h-4 mr-1.5" /> Cancel
        </Button>
        <Button type="submit" variant="primary" isLoading={isSaving}>
          <Save className="w-4 h-4 mr-1.5" /> Save Changes
        </Button>
      </div>
    </form>
  );
};
