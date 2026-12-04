const SUPABASE_URL = 'https://vyiarjqsorztodvngnhi.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_x7Y7bJ0hKpU3mSB__-S-9g_SR1D0By2';

const boomFoodApi = window.supabase?.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY) ?? null;
