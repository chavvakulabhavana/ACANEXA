import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { studentSelfService } from '../../services/studentSelfService.service';
import { LoadingScreen } from '../../components/shared/LoadingScreen';
import { CorrectionRequestPanel } from '../../components/shared/CorrectionRequestPanel';

export const CorrectionRequestsPage: React.FC = () => {
  const { data, isLoading } = useQuery({
    queryKey: ['studentSelfProfile'],
    queryFn: () => studentSelfService.getProfile(),
  });

  if (isLoading) return <LoadingScreen />;

  const fieldOptions = data?.correctionFields || [
    { value: 'full_name', label: 'Official Full Name' },
    { value: 'date_of_birth', label: 'Date of Birth' },
    { value: 'gender', label: 'Gender' },
    { value: 'hall_ticket_number', label: 'Hall Ticket Number' },
    { value: 'section', label: 'Section' },
  ];

  return <CorrectionRequestPanel fieldOptions={fieldOptions} />;
};
