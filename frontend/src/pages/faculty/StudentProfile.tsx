import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { studentsService } from '../../services/students.service';
import { LoadingScreen } from '../../components/shared/LoadingScreen';
import { StudentProfileView } from '../../components/shared/StudentProfileView';
import { Button } from '../../components/ui/Button';

export const StudentProfile: React.FC = () => {
  const { hallTicket } = useParams<{ hallTicket: string }>();
  const navigate = useNavigate();

  const { data: studentData, isLoading, isError } = useQuery({
    queryKey: ['assignedStudentProfile', hallTicket],
    queryFn: () => studentsService.getStudentById(hallTicket!),
    enabled: Boolean(hallTicket),
    retry: false,
  });

  if (isLoading) return <LoadingScreen />;

  if (isError || !studentData) {
    return (
      <div className="p-12 text-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          Student Profile Not Found
        </h3>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          No student with hall ticket &ldquo;{hallTicket}&rdquo; was found in PostgreSQL.
        </p>
        <Button variant="primary" onClick={() => navigate('/faculty/students')}>
          Back to Students List
        </Button>
      </div>
    );
  }

  return (
    <StudentProfileView
      student={studentData}
      onBack={() => navigate('/faculty/students')}
      backLabel="Back to Students List"
    />
  );
};
