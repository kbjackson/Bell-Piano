# ssbmusic.com brand landing page

Static page for **Bell Piano Apps** (Susan Staples Bell Music Company). It links to the Bell Piano app at
https://bell-piano.ssbmusic.com and has a "Coming soon" panel for future apps.

Files: `index.html`, `styles.css`, `img/` (Bell Piano Academy logo, seal and favicons, copied from the app's `src/assets/brand/`). No build step.
All asset paths are relative, so you can open `index.html` straight from disk to preview it.

Placeholders (see also `docs/PLACEHOLDERS.md`): the coming-soon app names and blurbs, the welcome quote, and
the brand colours (same placeholder palette as the app).

## Put it live on VPS-03 (xCloud)

The root domain shows Cloudflare **error 525** because no site or certificate exists for `ssbmusic.com` on the server yet.

1. **Cloudflare DNS** (zone `ssbmusic.com`): make sure there is an `A` record for `@` → `2.25.128.13`, proxied (orange cloud),
   and a `CNAME` for `www` → `ssbmusic.com`, proxied. SSL/TLS mode stays **Full (strict)**.
2. **xCloud → VPS-03 → New Site → Blank PHP site** (xCloud's option for custom code; it serves `index.html` as-is).
   - Domain: `ssbmusic.com`, add `www.ssbmusic.com` as an alias if offered.
   - PHP version: any. No database needed.
3. **SSL**: on the new site, issue the **Let's Encrypt** certificate (same as you did for `bell-piano.ssbmusic.com`).
   If issuing fails while Cloudflare is proxied, either pause the orange cloud for a minute while it issues, or paste a
   Cloudflare Origin Certificate (Cloudflare → SSL/TLS → Origin Server → Create certificate) into xCloud's custom SSL option.
4. **Upload the files**. In xCloud's site overview, note the site user and web root (usually `/var/www/ssbmusic.com`).
   From the Mac, in a checkout of this repo:
   ```bash
   rsync -av --delete --exclude README.md -e "ssh -i ~/.ssh/cresora_booknow_ed25519" \
     sites/ssbmusic/ <site-user>@2.25.128.13:/var/www/ssbmusic.com/
   ```
   (Or use xCloud's File Manager and upload the three files to the web root.) Remove xCloud's default `index.php` if
   it created one, so `index.html` is served.
5. Visit https://ssbmusic.com and https://www.ssbmusic.com.

No NGINX customization is needed: xCloud's default static-file rules serve `.css`, `.webp` and `.png` from disk, which is exactly
what this site wants. This site is separate from the Bell Piano app (port 3500) and BookNow (port 3100); nothing else on
the server changes.
