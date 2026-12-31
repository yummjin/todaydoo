#!/bin/bash
# macOS universal 빌드 + ad-hoc 서명 + DMG 재생성
# 애플 개발자 인증서 없이 배포 가능한 형태로 패키징해요.
#
# 사용법: ./build-mac.sh [버전]
# 예시:   ./build-mac.sh 1.0.1

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
VERSION="${1:-$(grep '"version"' "$SCRIPT_DIR/package.json" | head -1 | sed 's/.*"\([0-9.]*\)".*/\1/')}"
TARGET="universal-apple-darwin"
BUNDLE_DIR="$SCRIPT_DIR/src-tauri/target/$TARGET/release/bundle"
APP_PATH="$BUNDLE_DIR/macos/TodayDoo.app"
DMG_SRC="$BUNDLE_DIR/dmg/TodayDoo_${VERSION}_universal.dmg"
DMG_OUT="$SCRIPT_DIR/TodayDoo_${VERSION}_universal.dmg"

echo "▶ TodayDoo $VERSION macOS universal 빌드"

# 1. Tauri 빌드
cd "$SCRIPT_DIR"
./node_modules/.bin/tauri build --target "$TARGET"

# 2. .app ad-hoc 서명
echo "▶ ad-hoc 서명 적용..."
codesign --force --deep --sign - "$APP_PATH"
echo "  서명 완료: $(codesign -dv "$APP_PATH" 2>&1 | grep Authority || echo 'ad-hoc')"

# 3. 서명된 .app으로 DMG 재생성
echo "▶ 서명된 DMG 생성..."
TMPDIR="$(mktemp -d)"
trap "rm -rf '$TMPDIR'" EXIT

cp -r "$APP_PATH" "$TMPDIR/"
ln -sf /Applications "$TMPDIR/Applications"

hdiutil create \
  -volname "TodayDoo" \
  -srcfolder "$TMPDIR" \
  -ov \
  -format UDZO \
  "$DMG_OUT" \
  > /dev/null

echo "✓ 완료: $DMG_OUT"
echo ""
echo "설치 후 처음 열 때 '확인할 수 없는 개발자' 경고가 나오면:"
echo "  시스템 설정 → 개인 정보 보호 및 보안 → '확인 없이 열기' 클릭"
echo "  또는: xattr -cr /Applications/TodayDoo.app"
