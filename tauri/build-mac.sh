#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
VERSION="${1:-$(grep '"version"' "$SCRIPT_DIR/package.json" | head -1 | sed 's/.*"\([0-9.]*\)".*/\1/')}"
TARGET="universal-apple-darwin"
BUNDLE_DIR="$SCRIPT_DIR/src-tauri/target/$TARGET/release/bundle"
APP_PATH="$BUNDLE_DIR/macos/TodayDoo.app"
DMG_OUT="$SCRIPT_DIR/TodayDoo_${VERSION}_universal.dmg"
ENTITLEMENTS="$SCRIPT_DIR/src-tauri/entitlements.plist"
SIGN_ID="Developer ID Application: Yujin Han (9YV6Z8QNVB)"
NOTARY_PROFILE="todaydoo-notary"

echo "▶ TodayDoo $VERSION macOS universal 빌드"

cd "$SCRIPT_DIR"
./node_modules/.bin/tauri build --target "$TARGET"

echo "▶ Developer ID 서명 적용..."
codesign --force --deep \
  --sign "$SIGN_ID" \
  --options runtime \
  --entitlements "$ENTITLEMENTS" \
  "$APP_PATH"
echo "  서명 완료: $(codesign -dv "$APP_PATH" 2>&1 | grep Authority | head -1)"

echo "▶ DMG 생성..."
TMPDIR_DMG="$(mktemp -d)"
trap "rm -rf '$TMPDIR_DMG'" EXIT

cp -r "$APP_PATH" "$TMPDIR_DMG/"
ln -sf /Applications "$TMPDIR_DMG/Applications"

hdiutil create \
  -volname "TodayDoo" \
  -srcfolder "$TMPDIR_DMG" \
  -ov \
  -format UDZO \
  "$DMG_OUT" \
  > /dev/null

echo "▶ DMG 서명..."
codesign --force --sign "$SIGN_ID" "$DMG_OUT"

echo "▶ Apple 공증 제출 중... (1~5분 소요)"
xcrun notarytool submit "$DMG_OUT" \
  --keychain-profile "$NOTARY_PROFILE" \
  --wait

echo "▶ 공증 티켓 스테이플..."
xcrun stapler staple "$DMG_OUT"

echo ""
echo "✓ 완료: $DMG_OUT"
