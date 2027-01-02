# Memory Jar for Android

Only the Memory Jar from Yearly, as a phone app. No account and no server.

- The jar itself is the extension's code, from `../newtab/src/jar/`. `src/` holds
  what differs on a phone: settings, reminders, saving and Google sign-in.
- The app opens on the jar alone. Android's own opening screen shows the same
  drawing in the same place (`scripts/icons.js`), and the page takes it from there.
  The phone's "remove animations" setting turns all of the motion off.
- Backup uses the same file in the same hidden Google Drive folder as the
  extension, so both share one jar. That only works while the app's Google
  client ID is in the extension's Google Cloud project (501526163341).

## Build the APK, on a Mac

    cd app
    npm run apk

The app file lands in `app/dist/`. The first run makes the signing key in
`~/.android/memory-jar.jks`, with its password in `memory-jar.properties` beside
it. Back both up: without them, phones refuse updates to the installed app.

For Drive backup, create an **Android** client ID once in Google Cloud, with the
package name and SHA-1 the build prints at the end.

`npm run bundle` makes the `.aab` file that Google Play takes instead of an APK.
Raise the version first: Play refuses a build number it has seen.

## Try changes on a phone without building

    npm run phone

Scan the code with the phone on the same Wi-Fi. The page reloads after each
change, like Expo Go. It is the app's screens in the phone's browser, with its
own separate slips. Google sign-in and reminders need the real app.

## Make old versions update

`memory-jar.json`, in the folder above, is served at
https://yearly.heynitin.com/memory-jar.json. Anyone on a version older than
`oldest` is asked to update each time they open the app. They can still add
slips. `message` replaces the usual wording if it isn't empty. Only raise
`oldest` once that version is live on Google Play.

## Check it

`npm install` here and in the folder above, then `npm run check`. It runs the app
at phone size with a stand-in phone and Drive, then the app and the real
extension sharing one jar. It can't build the Android half.

## New version

Raise `version` in `package.json`. Android's build number follows from it.
