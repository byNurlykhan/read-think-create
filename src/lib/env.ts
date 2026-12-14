function envValue(value: string | undefined): string {
  return (value ?? '').trim();
}

export const supabaseConfig = {
  url: envValue(import.meta.env.VITE_SUPABASE_URL),
  anonKey: envValue(import.meta.env.VITE_SUPABASE_ANON_KEY),
};

export const isSupabaseConfigured = Boolean(supabaseConfig.url && supabaseConfig.anonKey);

export const ulanConfig = {
  url: envValue(import.meta.env.VITE_ULAN_WEBHOOK_URL),
  token: envValue(import.meta.env.VITE_ULAN_WEBHOOK_TOKEN),
};

export const schoolName = envValue(import.meta.env.VITE_SCHOOL_NAME) || 'Мектеп';
