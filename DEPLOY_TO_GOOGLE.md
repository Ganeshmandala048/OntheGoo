# Launching "On the Go" to Google for Free

**On the Go** is built as a full-stack Progressive Web App (PWA) + Node.js/SQLite/WebSocket server, meaning it runs as **both a Web App and an installable Android/iOS Mobile App** from a single codebase.

## 1. Free Web & Mobile PWA Launch on Google Cloud Run (Recommended)
Google Cloud Run provides an **Always Free** tier (2 million requests/month).

1. Install the Google Cloud CLI (`gcloud`) and sign in:
   ```bash
   gcloud auth login
   gcloud config set project YOUR_GOOGLE_CLOUD_PROJECT_ID
   ```
2. Build and deploy directly from this folder using the included `Dockerfile`:
   ```bash
   gcloud run deploy on-the-go-api \
     --source . \
     --region asia-south1 \
     --allow-unauthenticated
   ```
3. You get an instant `https://on-the-go-api-xxxx.a.run.app` URL!
4. Submit that URL in **Google Search Console** so it is indexed on Google Search for free.
5. Open the URL on any Android phone in Chrome -> tap **"Get Mobile App"** (or Chrome Menu -> *Install app*) to install **On the Go** directly onto the home screen like a native Android app!

## 2. Optional: Firebase Hosting + Cloud Run
An included `firebase.json` is ready if you want a custom `web.app` domain on Firebase's free Spark/Blaze setup:
```bash
npm run build
firebase deploy --only hosting
```

## 3. Packaging as an Android APK / Play Store App (Trusted Web Activity)
Once deployed to an HTTPS URL, you can wrap your live PWA into an Android app for free using Google's **Bubblewrap** CLI:
```bash
npm i -g @bubblewrap/cli
bubblewrap init --manifest https://YOUR_LIVE_URL/manifest.json
bubblewrap build
```
> **Note on Google Play Store**: Creating and running the PWA/APK itself is 100% free, though publishing onto the Google Play Store catalog requires Google's one-time Play Console developer registration fee ($25 USD). Hosting on Firebase / Cloud Run and installing as a PWA on Android is completely free.
