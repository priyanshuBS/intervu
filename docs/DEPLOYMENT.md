# Put Intervu online

This guide uses Vercel, with the same Neon, Google, Groq, Resend and Azure accounts as local development. Examples use `intervu.example.com`. Replace it with your own address.

Never paste a key into a file that Git tracks. Keys belong in `.env.local` and in Vercel's settings.

## 1. Before you start

- Run `npm run check`. It must pass.
- Add a contact email address to `src/app/(site)/privacy/page.tsx` and `src/app/(site)/terms/page.tsx`, and read both pages. They are a starting point and not legal advice.
- Choose the address of the site. A subdomain such as `intervu.example.com` is enough.

## 2. Create a production database

Keep test data and real users apart.

1. In the [Neon console](https://console.neon.tech), create a new project for production. Choose a region close to your users.
2. Copy its connection string.
3. Create the tables. In PowerShell, in the project folder:

   ```powershell
   $env:DATABASE_URL = "the production connection string"
   npm run db:migrate
   Remove-Item Env:DATABASE_URL
   ```

   The last line matters: it makes later commands use `.env.local` again.

## 3. Create the Vercel project

1. Sign in to [Vercel](https://vercel.com/new) with GitHub and import the `intervu` repository. Vercel recognises Next.js, so keep the build settings.
2. Open **Environment Variables** and add these for **Production**:

   | Variable                                   | Value                                                                |
   | ------------------------------------------ | -------------------------------------------------------------------- |
   | `DATABASE_URL`                             | The production database from step 2                                  |
   | `BETTER_AUTH_SECRET`                       | A new secret, not the local one. `.env.example` says how to make one |
   | `BETTER_AUTH_URL`                          | `https://intervu.example.com`, without a slash at the end            |
   | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | From Google                                                          |
   | `GROQ_API_KEY`                             | From Groq                                                            |
   | `RESEND_API_KEY`, `EMAIL_FROM`             | Optional. Without them, email sign-in and report emails are hidden   |
   | `AZURE_SPEECH_KEY`, `AZURE_SPEECH_REGION`  | Optional. Without them, pronunciation practice is hidden             |

3. Select **Deploy**.

After changing a variable, redeploy. A running deployment keeps the old values.

## 4. Connect your address

1. In the Vercel project, open **Settings > Domains** and add `intervu.example.com`.
2. Vercel shows a CNAME record. Add it where you manage the DNS of your domain, and wait until Vercel shows the domain as valid.
3. Check that `BETTER_AUTH_URL` is exactly this address. Sign-in fails when they differ, so it also does not work on Vercel's preview addresses.

## 5. Let people sign in with Google

In [Google Auth Platform](https://console.cloud.google.com/auth/overview):

1. Under **Clients**, open the web client and add the redirect URI `https://intervu.example.com/api/auth/callback/google`. Keep the localhost one for development.
2. Under **Branding**, add the links to your home page, `/privacy` and `/terms`.
3. Under **Audience**, publish the app. Until then, only test users can sign in.

## 6. Turn on pronunciation practice (optional)

1. Open [Create Speech service](https://portal.azure.com/#create/Microsoft.CognitiveServicesSpeechServices) in the Azure portal.
2. Choose a region close to your users, such as Central India, and the pricing tier **Free F0**.
3. When it is ready, select **Go to resource**, then **Keys and Endpoint**.
4. Set `AZURE_SPEECH_KEY` to **KEY 1** and `AZURE_SPEECH_REGION` to the short name of the **Location/Region**, such as `centralindia`.

The free tier has 5 hours of audio a month. The default limit of 20 recordings a day stays within it.

## 7. Check the live site

- Sign in with Google, with an emailed code, and with an account that is not a test user.
- Upload a resume and finish one spoken interview on a phone. The microphone only works on `https` addresses and on localhost.
- Email yourself the report, and check that its link opens the live site.
- Delete a test account under **Account**.
- Open `/sitemap.xml`. It must show your address and not localhost.

## 8. Updates

Every push to `main` deploys a new version. When a change adds a file to `drizzle/`, run step 2.3 **before** you push, or the new code looks for columns that do not exist yet.

To undo a bad version, open **Deployments** in Vercel and promote an earlier one.

## Limits to know

| Service | Free plan                          | What it means                                                                                |
| ------- | ---------------------------------- | -------------------------------------------------------------------------------------------- |
| Groq    | About 100 requests a day per model | Roughly 11 interviews a day for **all users together**. Upgrade before inviting many people  |
| Resend  | 100 emails a day, 3,000 a month    | Sign-in codes and reports share it. The app sends at most 40 reports a day                   |
| Azure   | 5 hours of audio a month           | Covered by the default daily limit                                                           |
| Vercel  | Uploads of up to 4.5 MB            | The app allows 4 MB. Check in Vercel's terms whether the free Hobby plan fits how you use it |

On a paid Groq plan, raise `DAILY_AI_REQUESTS_PER_USER` and `DAILY_AI_REQUESTS_TOTAL`. On a paid Azure tier, raise `DAILY_PRONUNCIATION_PER_USER` and `DAILY_PRONUNCIATION_TOTAL`.

## When something fails

Open **Logs** in the Vercel project. Error messages name the problem but never contain keys, resumes or answers.

| Problem                                   | Likely cause                                                                                    |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Every page shows an error after deploying | A variable is missing. The log lists which one                                                  |
| Google says `redirect_uri_mismatch`       | The redirect URI in step 5 does not match the address exactly                                   |
| Codes or reports do not arrive            | `EMAIL_FROM` does not use the domain verified in Resend, or the daily limit is reached          |
| "Pronunciation practice is not available" | `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION` do not belong together, or the free hours are used |
| "Column does not exist" in the log        | The migrations did not run on the production database                                           |
