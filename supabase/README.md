# Supabase backend (H5P tracking)

Static H5P content stays on GitHub Pages. This folder is deployed to **Supabase** (database, auth, edge functions).

## Auth model

- **Learners**: no Supabase Auth, no magic links. They enter email on **index.html** only; if assigned, they get a signed **learner session** token (`sessionStorage`). Other pages redirect to index when no session exists.
- **Admins**: email + **password** only (`admin-login.html`). Create users manually in the dashboard.

## One-time setup

1. Create a project at [supabase.com](https://supabase.com).
2. Install CLI: `npm i -g supabase` (or use `npx supabase`).
3. Link: `supabase link --project-ref YOUR_REF`
4. Apply migrations: `supabase db push --remote --yes`
5. Set secrets:
   ```bash
   supabase secrets set FINISH_TOKEN_SECRET="$(openssl rand -base64 32)"
   supabase secrets set LEARNER_SESSION_SECRET="$(openssl rand -base64 32)"
   supabase secrets set REQUIRE_ASSIGNMENT=true
   ```
6. Deploy functions (all with `--no-verify-jwt --yes`):
   ```bash
   for fn in finish-token h5p-finished check-access content-user-data assignments course-report xapi-ingest \
     learner-lookup learner-session my-assignments assignment-progress; do
     supabase functions deploy "$fn" --no-verify-jwt --yes
   done
   ```
7. **Auth → Providers**: enable **Email** with **password** sign-in for admins. You can disable magic link / OTP for learners.
8. Copy **Project URL** and **anon / publishable key** into [`../assets/tracking/config.js`](../assets/tracking/config.js).

### Create an admin user

1. **Authentication → Users → Add user** (email + password, auto-confirm).
2. Ensure a `profiles` row exists (created by trigger) and set role:
   ```sql
   update public.profiles set role = 'admin' where email = 'you@school.example';
   ```

Learners do **not** need Auth users—only rows in `course_assignments` (via **Assign**).

## Pilot test checklist

| Step | Action | Expected |
|------|--------|----------|
| 1 | `admin-login.html` → password | Assign / Reports work |
| 2 | `assign.html` → learner email → `waves-and-light` | `course_assignments` row |
| 3 | Gate: learner email → `physics.html` | Assigned list only |
| 4 | Gate: unknown email | Empty page |
| 5 | `waves-and-light.html` as learner | H5P loads |
| 6 | Complete book | `course_attempts.email` + assignment `completed` |
| 7 | `dashboard.html?course=waves-and-light` | Score / status |

## Local static site

```bash
npx serve -l 5500
# open http://127.0.0.1:5500/physics.html
```

No Supabase email redirects required for learners.

## Local functions (optional)

```bash
supabase functions serve --env-file supabase/.env.local
```

Use `supabase/.env.example` as a template (never commit `.env.local`).

## Security note

Learner access is **email-only** for the prototype (anyone who knows the email can act as that learner). Add invite PINs later if needed.