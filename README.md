# Writing and accountability

[Home](https://eitronic.github.io/) · [Archive](https://eitronic.github.io/writing/) · [RSS](https://eitronic.github.io/feed.xml) · [Dashboard](https://eitronic.github.io/accountability/) · [Owner check-in](https://eitronic.github.io/check-in/)

GitHub Pages builds this public repository with Jekyll. The separate [data repository](https://github.com/eitronic/accountability-data) contains one public JSON file. Check-ins commit directly to the data repository so they do not trigger site builds. GitHub handles authentication and writes. No Google project, external task app, database, paid service or server is required.

## Appearance

The site opens in dark mode, including the check-in page. Use the moon at the upper left to switch to light mode and the sun to return to dark mode. A browser that allows local storage remembers the chosen theme across visits. The only saved preference is the word `light` or `dark`.

## First sign-in

1. Open [GitHub’s fine-grained token form](https://github.com/settings/personal-access-tokens/new?name=Daily+check-in&target_name=eitronic&contents=write&expires_in=90) as the repository owner. Pick a short expiration you can renew. Select **Only select repositories** and **eitronic/accountability-data** alone. Give **Contents → Read and write** plus the required read-only metadata. Review the summary before generating it. Never grant the editor access to the blog.
2. Save this token in your password manager under the check-in site's HTTPS origin, with username `eitronic`. Do not send it to anyone, put it in an issue or commit it. Never enter your GitHub password here. Check the domain before autofilling.
3. Open [Daily check-in](https://eitronic.github.io/check-in/) directly and sign in. Bookmark it on desktop. On iPhone open it in Safari, tap Share, then Add to Home Screen and Add. Choose Open as Web App if offered. An internet connection is required.
4. Sign out when finished. The app keeps its token in JavaScript memory and sends it only to api.github.com over HTTPS. It clears the session on page exit, reload, or after about 15 minutes without an API request. A password manager can remember it separately. On expiry create a replacement, update your password manager and revoke the old token under [GitHub settings](https://github.com/settings/personal-access-tokens). Revoke immediately if exposed.

### Quick check-in on iPhone

Use the [iPhone setup page](https://eitronic.github.io/iphone-check-in/) for a daily notification that opens today's checklist in Scriptable. The script saves directly to the same data file and uses the same New York day and validation as the web editor. Use the web editor for schedule changes and historical corrections. The script stores its dedicated GitHub credential in Scriptable's Keychain. Revoke it in GitHub settings when retiring the phone or this integration, and disable Scriptable notifications in iPhone Settings if you no longer want the reminder.

The login page and its code are public. GitHub verifies your account and enforces write permissions. A read-only owner token may authenticate but cannot save. Anyone who obtains a write token can modify the entire selected data repository directly. Keep the site and data repositories owner-controlled, review any proposed changes, avoid third-party scripts on the same origin and protect the GitHub account with two-factor authentication. The UI uses no analytics, cookies, service workers or browser storage for secrets.

## Check in

- Select **+ Add**, enter a public name, choose the first date to track and select a schedule. You may backdate the start. Daily schedules can use any subset of weekdays. A weekly target allows 1–7 distinct days, a monthly target 1–31. Short months cap the goal at their actual length. Choose **Publish**.
- Pick a date with the calendar or arrows. Days follow America/New_York even while travelling. Only scheduled days through today can be edited. Check to publish a completion. Uncheck to clear it. **Missed** records an explicit miss and a second tap clears it. Wait for **Saved to GitHub** before closing. The record always belongs to the selected day.
- **Edit** starts a new tracking period today, or tomorrow if today already has a report. Older names, schedules and reports remain in history. For changes before the first report on the start date, the current definition is replaced and its previous version remains in Git history. **Retire** removes the item from the active list immediately. Today stays editable and future dates stop. Correct earlier entries by selecting their dates, even after retirement.
- If another device saved first, GitHub rejects the stale file revision. Use **Refresh**, inspect the chosen date and reapply only the intended change. After a network interruption, confirm the public record before retrying. Saves are never queued offline.

All names, schedules, outcomes, revisions and commit timestamps are **public**. Clearing an entry cannot erase its prior commits or third-party copies. Do not enter private material. The editor uses a GitHub noreply commit address. Check your own GitHub email privacy settings before making manual commits.

## Read the dashboard

The score runs from December 16, 2026 and continues across heatmap years. Each scheduled day counts once. Finishing every checkbox available that day counts as a complete day, including any flexible goals shown that day. Days with nothing scheduled are excluded from the percentage. Today stays open until every item is done, a miss is recorded or the day ends in New York. An unreported day remains unreported in the heatmap but does not earn credit for full completion. Corrections recalculate the score.

Winner means at least 80% of scheduled days were complete. Loser means below 80%. The countdown assumes the next scheduled days are all incomplete for a Winner or all complete for a Loser. It uses exact counts before rounding the display.

Each commitment has one heatmap. From top to bottom the rows are M, T, W, Th, F, Sa, Su. Columns run left to right by week. The first year runs from December 16, 2026 through December 15, 2027, inclusive. A new year starts each December 16 in New York. Earlier records remain in the data repository and can still be corrected in the editor.

Each commitment has a different color. Subtle changes in shade mark month boundaries, including those within a week. Bright squares show completions, rust means explicitly missed, a muted shade marks unreported days, outlined squares are unscheduled and faint squares are upcoming. Hover over a square to inspect the date and status. Changing a schedule without changing the name keeps the history together. Renaming preserves the old name on its original dates.

The dashboard polls while visible, initially every 20 seconds and then every two minutes when quiet. Other tabs on the same origin receive a refresh signal when available. Anonymous GitHub API limits apply. A cached fallback may be several minutes behind. The editor always reads the authenticated repository file.

## Publish Markdown

Use [New post](https://github.com/eitronic/eitronic.github.io/new/main/_posts) or open the [posts folder](https://github.com/eitronic/eitronic.github.io/tree/main/_posts) and choose Add file → Create new file. Name the file `YYYY-MM-DD-short-title.md`, using the publication date in New York. Paste a header like this and write below it.

```markdown
---
title: "The title of my essay"
description: "A short summary for the archive, RSS and search."
---

Opening paragraph with a [link](https://example.org).

## A section

More text with *emphasis*.
```

Preview and commit to main. To edit, open the file, click the pencil, preview and commit. Keep the filename to preserve links. Every branch is public. Draft privately off GitHub. Use today's date or earlier. Future-dated posts may need a new build when their date arrives. The archive, homepage, canonical metadata, sitemap and RSS 2.0 feed update on deployment. Check [Pages runs](https://github.com/eitronic/eitronic.github.io/actions) and open the published URL. The first site note, “What a blank day means”, is ordinary Markdown and can be edited or removed.

## Maintenance and recovery

Keep Settings → Pages on **Deploy from a branch**, main, root, with HTTPS enforced. No custom workflow is needed. For a future domain, [verify ownership and configure Pages and DNS](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site), update `url` in `_config.yml` to the new HTTPS origin, leave `baseurl` empty, then verify canonical links, the feed and sign-in on the new domain. Recreate the home-screen shortcut and update the saved credential origin after verification. No domain was purchased.

1. For a single incorrect day, correct it in the editor. For a bad bulk change, pause check-ins, download the latest file and review [public.json history](https://github.com/eitronic/accountability-data/commits/main/public.json). Open the last good version and copy its raw contents. Retain any valid later changes you need.
2. Validate the candidate if possible. With recent Node.js in a local copy of the site, save the public candidate outside the site as `../candidate.json` and run the command below. Review it for personal information independently.
3. Edit the latest public.json on GitHub, paste the reviewed candidate and commit to main as a new revision. Avoid force pushes. Refresh the editor, inspect the restored dates in the dashboard and reopen the editor on other devices. If only the blog broke, restore the affected site files from their history in the same way.
4. Keep independent copies of both repositories. Periodically pull with `git pull --ff-only` inside each clean checkout and create a dated backup with `git bundle create ../backup-name.bundle --all`, using distinct names. Recover to a fresh folder with `git clone backup-name.bundle restored`. Check the remote before pushing. A historical backup will lack later check-ins.
5. The app stops before 950,000 bytes to stay within the GitHub Contents API's normal JSON read size. Monitor public.json as history grows. Before reaching the limit, back up the full repository and extend the reader and editor to handle yearly files. Never discard old rows to free space.

```sh
node --input-type=module -e "import {validate} from './assets/model.js'; import fs from 'node:fs'; validate(JSON.parse(fs.readFileSync('../candidate.json','utf8'))); console.log('Valid')"
```

## Development tests

Run `node tests/model.mjs`, `node tests/calendar.mjs` and `node tests/score.mjs` with Node 22.12 or later. To exercise the editor against simulated GitHub responses, serve this directory with `python3 -m http.server 8029 --bind 127.0.0.1` and run `node tests/editor.cjs` in another terminal with Playwright and Chromium available. Use the live Pages build for the Jekyll templates. Testing real writes creates public history. See GitHub's [credential guidance](https://docs.github.com/en/rest/authentication/keeping-your-api-credentials-secure) and [Contents API](https://docs.github.com/en/rest/repos/contents).
