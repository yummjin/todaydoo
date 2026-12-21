#!/usr/bin/env node
import { readFileSync } from 'fs';

const msgFile = process.argv[2];
const raw = readFileSync(msgFile, 'utf-8');

// 첫 번째 비어있지 않은 비주석 라인 (subject line)
const subject = raw
  .split('\n')
  .filter((l) => !l.startsWith('#') && l.trim() !== '')
  .at(0) ?? '';

const RED = '\x1b[31m';
const NC = '\x1b[0m';

function fail(msg) {
  process.stderr.write(`${RED}✖ ${msg}${NC}\n`);
  process.exit(1);
}

// ── 1. 형식: type(scope): 메시지 ─────────────────────────────────────────────
// scope: 영문/숫자/하이픈/슬래시/* 조합, * 허용 (전체 변경 시)
if (!/^[a-z]+\([a-zA-Z0-9_/*-]+\): .+/.test(subject)) {
  fail(
    `형식 오류 — type(scope): 메시지 형식을 사용해주세요.
  scope에 * 허용 (전체 변경 시)
  예시: feat(client): 할일 추가 기능을 구현해요`,
  );
}

// ── 2. 한국어 해요체 (~요 / ~니다) ───────────────────────────────────────────
const message = subject.replace(/^[a-z]+\([^)]+\): /, '');
if (!/(요|니다)[.!]?$/.test(message)) {
  fail(
    `해요체 오류 — 메시지를 ~해요 / ~합니다 / ~됩니다 로 끝내주세요.
  예시: 할일 추가 기능을 구현해요`,
  );
}

// ── 3. 가운데점 금지 (· U+00B7, ・ U+30FB, • U+2022) ─────────────────────────
if (/[·・•]/.test(subject)) {
  fail('가운데점 금지 — · ・ • 는 사용할 수 없습니다.');
}

// ── 4. 긴 구분선 금지 (3개 이상 연속 -, =, _) ────────────────────────────────
if (/[-=_]{3,}/.test(subject)) {
  fail('긴 구분선 금지 — ---, ===, ___ 등은 사용할 수 없습니다.');
}
