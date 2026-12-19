import type { Backend } from './backend';
import { isSupabaseConfigured } from './env';
import { LocalBackend } from './localBackend';
import { SupabaseBackend } from './supabaseBackend';
import { isPublicDemo } from './demoMode';

let backendInstance: Backend | null = null;

export function getBackend(): Backend {
  if (!backendInstance) {
    // Демо сілтемемен ашылса, барлық дерек тек осы құрылғының ішінде, нағыз дерекқорға тимейді.
    backendInstance =
      isSupabaseConfigured && !isPublicDemo() ? new SupabaseBackend() : new LocalBackend();
  }
  return backendInstance;
}
