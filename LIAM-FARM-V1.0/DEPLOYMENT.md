# Deployment manual

Perintah di bawah ini untuk pengguna yang menyiapkan hosting. Tidak ada deployment dalam pekerjaan ini.

## Supabase

1. Create a Supabase project and install the Supabase CLI. Authenticate with `supabase login`.
2. From this directory run `supabase link --project-ref YOUR_PROJECT_REF`, followed by `supabase db push`. Skip `supabase init` when using the existing config.
3. Enable email/password in Supabase Auth. Set the production Site URL. Add `https://YOUR_DOMAIN/auth/callback` and `https://YOUR_DOMAIN/auth/callback?mode=reset` to allowed redirect URLs, plus the equivalent localhost entries for development. Verify confirmation and password reset with a real inbox. Supabase's built-in mailer is restricted. Configure a custom SMTP transport for public registration.
4. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from the project's Connect dialog. `NEXT_PUBLIC_SUPABASE_ANON_KEY` is a legacy fallback. Configure the private legacy `SUPABASE_SERVICE_ROLE_KEY` for the worker. Keep it out of browser builds and logs.

## Vercel

1. Import the project using `liam-farm` as the root if deploying it from a parent repository, or run `npx vercel link` from within this directory. Select Node.js 24.x and the Next.js preset. When the repository contains the extracted ZIP contents at its root, leave Root Directory at the repository root. Use npm ci and npm run build if overriding the preset commands.
2. Add the variables shown in `.env.example` for the Production environment. Set `NEXT_PUBLIC_APP_URL` to the HTTPS origin. Generate VAPID keys with `npm run vapid` and set `VAPID_SUBJECT` to a monitored `mailto:` address. Generate the scheduler secret with `openssl rand -hex 32`.
3. Run `npm ci && npm run build`, then `npx vercel --prod` using an authenticated Vercel CLI. Save the assigned HTTPS URL in Supabase Auth and use the actual domain in the scheduler. Redeploy when updating public build-time variables.
4. Confirm that a fresh account has no farms. Test push registration, test delivery and scheduled delivery on real devices.

## Scheduler

Enable Supabase Cron and pg_net. Create two Vault entries named `liam_app_url` and `liam_cron_secret` in the Supabase UI. Use the HTTPS origin without a trailing slash. In the Supabase SQL editor, run [supabase/scheduler/liam-push.sql](supabase/scheduler/liam-push.sql) to register the one-minute job.



Check `cron.job_run_details` for SQL job health and `net._http_response` for HTTP worker outcomes. A successful SQL dispatch can precede an HTTP failure. If the worker returns 401, verify both secret values and remove trailing whitespace. If the test notification fails, check VAPID key pairing, browser support, subscription ownership, and credentials. If Vercel Deployment Protection is enabled, the scheduler needs deployment access independent of application authentication. Notifications can be delayed or suppressed by device settings, connectivity, and delivery services.

## Plans, storage, and backups

- Vercel Hobby Cron allows one execution per day. The deployment uses Supabase Cron for frequent requests. Vercel restricts Hobby to personal noncommercial use. Use a commercial-eligible plan for business operations. [Vercel Hobby](https://vercel.com/docs/plans/hobby) · [Vercel Cron usage and pricing](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing)
- Supabase recommends at most eight concurrent cron jobs of up to ten minutes each. At review, Free listed 500 MB database size, 50,000 monthly active users, and inactivity pausing. Pro listed 8 GB disk per project before usage charges. Confirm current limits and terms before launch. [Supabase Cron](https://supabase.com/docs/guides/cron) · [Supabase pricing](https://supabase.com/pricing)
- Migration `202611290009_private_storage.sql` creates the private `liam-private` bucket. Confirm JPEG/PNG/WebP/PDF upload and authenticated download, and verify an unrelated account cannot list or access an object. Leave the bucket private. For account removal, first review files owned by the account or attached to a farm being removed. A Supabase Auth deletion can be blocked by owned Storage objects. Keep a separate backup of Storage objects.
- Configure managed backups for the selected Supabase plan. For a logical application data export, run `supabase db dump --linked --data-only --schema public --file liam-data.sql` in an access-controlled directory. Keep migrations separately. A public-schema export alone cannot restore Auth users or Storage objects. Validate recovery by restoring to a separate project. [Supabase backup and restore](https://supabase.com/docs/guides/platform/backups)


## Ekspor sumber ke GitHub

Ekstrak `LIAM-FARM-V1.0.zip`. Buka terminal di direktori `LIAM-FARM-V1.0` hasil ekstraksi. Di GitHub, buat repositori kosong tanpa README atau berkas lain. Ganti `NAMA_AKUN` dengan nama akun GitHub Anda.

```sh
git init -b main
git add .
git status --short
git commit -m "LIAM FARM V1.0"
git remote add origin https://github.com/NAMA_AKUN/liam-farm.git
git push -u origin main
```

Jika tautan ZIP tidak berfungsi, buka folder `liam-farm` di panel berkas ruang kerja dan unduh sumber melalui panel tersebut. Pakai daftar berkas pada panduan ini untuk membentuk folder bersih sebelum menjalankan Git. Salin `app/`, `lib/`, `public/`, `supabase/`, `tests/`, berkas dokumentasi Markdown, `.env.example`, `.gitignore`, `package.json`, `package-lock.json`, dan konfigurasi ESLint, PostCSS, Playwright, TypeScript, Vercel, dan Vitest dari direktori proyek. Simpan nilai rahasia di Supabase Vault atau Vercel Environment Variables.

Vercel mendukung preset Next.js dan Node.js 24.x yang digunakan oleh paket ini. `package.json` menetapkan Node.js 24.x agar sama dengan lingkungan verifikasi lokal. [Preset Next.js di Vercel](https://vercel.com/docs/frameworks/full-stack/nextjs) · [Versi Node.js yang didukung Vercel](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)
