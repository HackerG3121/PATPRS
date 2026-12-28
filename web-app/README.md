# PATPRS — Self-Hosted Web App

`web-app/web/` is a **100% static web application** (HTML5, CSS3, vanilla JavaScript, Chart.js) with **zero Google Apps Script dependency**. Deploy it on **any** server you control.

## Deploy on Your Own Server
Copy the contents of **`web-app/web/`** to your server's web root:
- **Nginx:** `root /var/www/patprs;` (serve `index.html` with HTTPS)
- **Apache:** copy into `/var/www/html/patprs/`
- **Caddy:** `file_server` pointing to `web-app/web/`
- **Node.js / Express / static server:** serve `web-app/web/` (see `dev/localServer.js` for a tiny built-in example including `/api/desktop-sessions`)
- **Cloudflare Pages / Netlify / GitHub Pages / Vercel:** set publish directory to `web-app/web`

## Enable Per-User Google Sign-In on Your Domain (Optional)
1. In Google Cloud Console, enable **Google Drive API**.
2. Create an **OAuth 2.0 Client ID** → **Web application**.
3. Under **Authorized JavaScript origins**, add your server URL (e.g. `https://patprs.yourdomain.com` and/or `http://localhost:3100`).
4. Paste the public **Client ID** (`xxxx.apps.googleusercontent.com`) into `web-app/web/config.js`:
   ```js
   GOOGLE_CLIENT_ID: 'your-client-id.apps.googleusercontent.com',
   ```
   *(Never put a Client Secret in frontend code.)*

Until a Client ID is set, **Try Offline** works out of the box with all 19 modules, Dark/Light themes, Notion-style Knowledge Base, and Desktop Monitor import.
