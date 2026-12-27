import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Edit3 } from 'lucide-react';
import { studentSelfService } from '../../services/studentSelfService.service';
import { LoadingScreen } from '../../components/shared/LoadingScreen';
import { ProfileCompletion } from '../../components/shared/ProfileCompletion';
import { StudentProfileView } from '../../components/shared/StudentProfileView';
import { StudentProfileEdit } from '../../components/shared/StudentProfileEdit';
import { Button } from '../../components/ui/Button';

export const MyProfilePage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [isEditing, setIsEditing] = useState(searchParams.get('edit') === '1');

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['studentSelfProfile'],
    queryFn: () => studentSelfService.getProfile(),
    retry: false,
  });

  if (isLoading) return <LoadingScreen />;

  if (isError || !data) {
    return (
      <div className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center space-y-2">
        <p className="text-sm font-bold text-rose-600 dark:text-rose-400">Unable to load your profile</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {(error as any)?.message || 'Your account may not be linked to a student record yet.'}
        </p>
      </div>
    );
  }

  const refreshProfile = () => {
    qc.invalidateQueries({ queryKey: ['studentSelfProfile'] });
    qc.invalidateQueries({ queryKey: ['studentSelfDashboard'] });
    qc.invalidateQueries({ queryKey: ['myProfileAuditLogs'] });
  };

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white text-left">
            {isEditing ? 'Edit Personal Profile' : 'My Profile'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 text-left">
            {isEditing
              ? 'Update your personal contact details. Official academic records require Admin approval.'
              : 'View your personal, academic, attendance, and examination details.'}
          </p>
        </div>
        {!isEditing && (
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setIsEditing(true);
              setSearchParams({ edit: '1' });
            }}
          >
            <Edit3 className="w-4 h-4 mr-1.5" /> Edit Profile
          </Button>
        )}
      </div>

      <ProfileCompletion
        completion={data.completion}
        onCompleteClick={
          !isEditing
            ? () => {
                setIsEditing(true);
                setSearchParams({ edit: '1' });
              }
            : undefined
        }
      />

      {isEditing ? (
        <StudentProfileEdit
          profile={data.profile}
          onSaved={() => {
            refreshProfile();
            setIsEditing(false);
            setSearchParams({});
          }}
          onCancel={() => {
            setIsEditing(false);
            setSearchParams({});
          }}
          onRequestCorrection={() => navigate('/student/correction-requests')}
        />
      ) : (
        <StudentProfileView student={data.profile} />
      )}
    </div>
  );
};
