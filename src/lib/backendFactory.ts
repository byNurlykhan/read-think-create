import type { Backend } from './backend';
import { isSupabaseConfigured } from './env';
import { LocalBackend } from './localBackend';
import { SupabaseBackend } from './supabaseBackend';

let backendInstance: Backend | null = null;

export function getBackend(): Backend {
  if (!backendInstance) {
    backendInstance = isSupabaseConfigured ? new SupabaseBackend() : new LocalBackend();
  }
  return backendInstance;
}
