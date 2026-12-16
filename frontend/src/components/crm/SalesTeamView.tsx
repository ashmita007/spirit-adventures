'use client';

import React from 'react';
import { useAuth } from '@/components/crm/auth-context';
import { CounsellorManagerPanel } from '@/components/crm/CounsellorManagerPanel';

interface SalesTeamViewProps {
  unassignedCount?: number;
  onFilterBySalesperson: (spId: number) => void;
  onChanged?: () => void;
  onNotify?: (msg: string, bad?: boolean) => void;
  externalCreateTrigger?: number;
  externalTargetTrigger?: number;
}

export const SalesTeamView: React.FC<SalesTeamViewProps> = ({
  unassignedCount = 0,
  onFilterBySalesperson,
  onChanged,
  onNotify,
  externalCreateTrigger = 0,
  externalTargetTrigger = 0,
}) => {
  const auth = useAuth();
  return (
    <CounsellorManagerPanel
      isManager={auth.isManager}
      unassignedCount={unassignedCount}
      onFilterBySalesperson={onFilterBySalesperson}
      onChanged={onChanged}
      onNotify={onNotify}
      externalCreateTrigger={externalCreateTrigger}
      externalTargetTrigger={externalTargetTrigger}
    />
  );
};
