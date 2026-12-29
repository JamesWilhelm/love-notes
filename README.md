# Love Notes

A tiny private mailbox for two, with cats. No accounts and nothing to build.

## Put it on GitHub Pages
1. Create a new **public** repository, e.g. `love-notes`.
2. **Add file > Upload files**, drag in everything from this folder (the files, not the folder), and commit.
3. **Settings > Pages**: Source "Deploy from a branch", Branch `main`, folder `/ (root)`, Save.
4. After a minute or two it's live at `https://YOUR-USERNAME.github.io/love-notes/`.

The repository holds only the app. Your notes, names and invite are never in it.

## Set up the phones
1. **iPhone first:** open the link in Safari, Share > **Add to Home Screen**, then open it from the new icon. (Safari and the icon keep separate storage, so always use the icon.)
2. Make your mailbox and tap **Send the invite**.
3. **Android:** open the invite in Chrome and join. Then Chrome menu > **Add to Home screen**.

## How it works
- Notes are saved on each phone (localStorage).
- To travel between phones, each note is encrypted on the phone and passed through [ntfy.sh](https://ntfy.sh), a free public relay that needs no account. ntfy sees scrambled text, not your notes.
- The relay holds messages for about 12 hours. If the other phone doesn't open the app in that time, the sender's app sends them again the next time it's open.
- The invite works once. When it's opened, the two phones agree on a fresh key that isn't in the invite, and the mailbox accepts only those two phones. Compare the five pictures in Settings > Your shared key to be sure you're paired with each other.
- **Change our key** (Settings) makes a new invite and cuts off the old key. Use it if a phone is lost or replaced, or a backup may have been seen. Notes stay on both phones.
- **Passcode** (Settings, optional) encrypts the notes saved on that phone. It can't be recovered if forgotten.
- **Backups** are encrypted with a password you choose. If you restore one on a new phone and notes don't flow, use Change our key.
- Clearing browser data or deleting the iPhone icon erases that phone's notes.

## Keep it safe
- Turn on two-factor authentication for GitHub: whoever controls the repository controls the app.
- Other sites on the same `YOUR-USERNAME.github.io` address share browser storage with this one, so host only code you trust there.
