
// Supabase project credentials
const SUPABASE_URL = 'https://vyiarjqsorztodvngnhi.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_x7Y7bJ0hKpU3mSB__-S-9g_SR1D0By2';

// Create Supabase connection
const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

console.log('Supabase client initialized');

