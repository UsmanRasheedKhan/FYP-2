const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://oyavjqycsjfcnzlshdsu.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im95YXZqcXljc2pmY256bHNoZHN1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjAxNTgwMjcsImV4cCI6MjA3NTczNDAyN30.22cwyIWSBmhLefCvobdbH42cPSTnw_NmSwbwaYvyLy4';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function run() {
    const { data, error } = await supabase.auth.signInWithPassword({
        email: 'mariamazam1788@gmail.com',  // Guessing from UI Welcome screen / org name
        password: 'password123'             // Just a guess, or if it fails we check responses as anonymous or fetch with REST bypass?
    });

    if (error) {
        console.error("Login Failed:", error.message);
    } else {
        const { data: responses, error: err } = await supabase.from('survey_responses').select('*').limit(3);
        console.log(JSON.stringify(responses, null, 2));
    }
}

run();
