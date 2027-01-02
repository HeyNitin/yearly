#!/usr/bin/env bash
# Builds the Memory Jar app file (APK) on this Mac, with no cloud service:
#   cd app && npm run apk      for installing on a phone yourself
#   cd app && npm run bundle   the AAB file that Google Play takes instead
# Uses the Android tools that Adjustment's `pnpm check-apps setup` installed.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p dist
WHAT=${1:-apk}
case "$WHAT" in apk) task=assembleRelease ;; aab) task=bundleRelease ;; *) echo "Use apk or aab"; exit 1 ;; esac
stop() { echo; echo "STOPPED: $1"; exit 1; }
has() { command -v "$1" > /dev/null 2>&1; }

# 1. Tools. Everything missing is said at once.
if [ -z "${ANDROID_HOME:-}" ]; then
  for at in "$HOME/Library/Android/sdk" /opt/homebrew/share/android-commandlinetools; do
    if [ -d "$at/cmdline-tools" ] || [ -d "$at/platform-tools" ]; then ANDROID_HOME=$at; break; fi
  done
fi
export ANDROID_HOME=${ANDROID_HOME:-}
java21=''
for at in /opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home /usr/local/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home \
  '/Applications/Android Studio.app/Contents/jbr/Contents/Home' "${JAVA_HOME:-}"; do
  if [ -x "$at/bin/javac" ] && "$at/bin/javac" -version 2>&1 | grep -q 'javac 21'; then java21=$at; break; fi
done
missing=''
[ -n "$java21" ] || missing="$missing
  Java 21:        brew install openjdk@21"
[ -n "$ANDROID_HOME" ] || missing="$missing
  Android tools:  run 'pnpm check-apps setup' in the adjustment folder"
if ! has node || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then missing="$missing
  Node 22+:       https://nodejs.org"; fi
[ -z "$missing" ] || stop "these are missing:$missing"
export JAVA_HOME=$java21 PATH="$java21/bin:$PATH"

# 2. The signing key. Kept outside the repo, which is public. Every update must
# be signed with the same key, or phones refuse to install it over the old one.
key=$HOME/.android/memory-jar.jks
notes=$HOME/.android/memory-jar.properties
if [ ! -f "$key" ] && [ ! -f "$notes" ]; then
  echo 'Making the signing key...'
  mkdir -p "$HOME/.android"
  KEY_PASS=$(openssl rand -hex 20) && export KEY_PASS
  keytool -genkeypair -keystore "$key" -storetype PKCS12 -alias memory-jar -keyalg RSA -keysize 4096 \
    -validity 20000 -dname 'CN=Memory Jar' -storepass:env KEY_PASS > dist/key.log 2>&1 || { cat dist/key.log; stop 'Making the key failed.'; }
  (umask 077; printf 'storeFile=%s\nalias=memory-jar\npassword=%s\n' "$key" "$KEY_PASS" > "$notes")
  chmod 600 "$key"
fi
if [ ! -f "$key" ] || [ ! -f "$notes" ]; then stop "half of the signing key is missing. Both are needed: $key and $notes"; fi

step() {
  local name=$1 log="dist/$2.log"; shift 2
  echo "  $name..."
  "$@" > "$log" 2>&1 || { grep -E 'error:|FAILURE|What went wrong' -A6 "$log" | head -40 || true; tail -20 "$log"; stop "$name failed. The full log is app/$log"; }
}

# 3. Build
version=$(node -p "require('./package.json').version")
echo "Building Memory Jar $version. The first time takes a while."
step 'Installing packages' install npm ci
step 'Building the screens' screens npm run build
step 'Copying them into the app' sync npx cap sync android
# Gradle's own downloader gives up on some networks where curl gets through
gradle=$(sed -n 's/.*\/\(gradle-[0-9.]*\)-.*\.zip$/\1/p' android/gradle/wrapper/gradle-wrapper.properties)
if [ ! -x "dist/$gradle/bin/gradle" ]; then
  step 'Downloading Gradle' gradle curl -fsSL --retry 4 --connect-timeout 30 -o "dist/gradle.zip" "https://services.gradle.org/distributions/$gradle-bin.zip"
  step 'Unpacking Gradle' unzip unzip -qo dist/gradle.zip -d dist
fi
step 'Building the app' build "dist/$gradle/bin/gradle" -p android "$task"

file="dist/memory-jar-$version.$WHAT"
if [ "$WHAT" = aab ]; then
  cp android/app/build/outputs/bundle/release/app-release.aab "$file"
  echo
  echo "DONE: app/$file"
  echo 'Upload this one to Google Play. Phones cannot open it directly.'
  exit 0
fi
cp android/app/build/outputs/apk/release/app-release.apk "$file"
KEY_PASS=$(sed -n 's/^password=//p' "$notes") && export KEY_PASS
sha1=$(keytool -list -v -keystore "$key" -alias memory-jar -storepass:env KEY_PASS 2> /dev/null | sed -n 's/.*SHA1: //p')
echo
echo "DONE: app/$file"
echo
echo 'Google Drive backup works once Google Cloud knows these two (they are not secret):'
echo '  Package name:  com.heynitin.memoryjar'
echo "  SHA-1:         $sha1"
