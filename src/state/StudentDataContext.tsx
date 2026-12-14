import { createContext, useContext } from 'react';
import type { StudentSnapshot } from '../lib/types';

export interface StudentDataContextValue {
  snapshot: StudentSnapshot;
  refresh: () => Promise<void>;
}

export const StudentDataContext = createContext<StudentDataContextValue | null>(null);

export function useStudentData(): StudentDataContextValue {
  const context = useContext(StudentDataContext);
  if (!context) throw new Error('useStudentData тек оқушы беттерінде қолданылады');
  return context;
}
