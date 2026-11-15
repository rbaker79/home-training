/* Cloud settings. Leave both values empty to run on this device only (no accounts).
 * To turn on accounts + cloud saving, follow "Cloud setup" in README.md and paste the two values
 * from your Supabase project (Project Settings -> API Keys / Data API). Both are safe to publish:
 * the publishable (or legacy "anon") key only allows what the database rules in supabase/schema.sql allow.
 */
window.HT = Object.assign(window.HT || {}, {
  CONFIG: {
    supabaseUrl: 'https://ipcbxwivfkgcgeizqcul.supabase.co',
    supabaseKey: 'sb_publishable_knX89xECF5UmUcSmuGFVHA_3AgJdY8n',   // publishable key: safe to be public
  },
});
