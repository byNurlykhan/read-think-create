import { createContext, useContext } from 'react';
import type { ClassInfo, TeacherSnapshot } from '../lib/types';

export interface TeacherDataContextValue {
  snapshot: TeacherSnapshot;
  refresh: () => Promise<void>;
  selectedClassId: string;
  setSelectedClassId: (classId: string) => void;
  selectedClass: ClassInfo | null;
}

export const TeacherDataContext = createContext<TeacherDataContextValue | null>(null);

export function useTeacherData(): TeacherDataContextValue {
  const context = useContext(TeacherDataContext);
  if (!context) throw new Error('useTeacherData тек мұғалім панелінде қолданылады');
  return context;
}
