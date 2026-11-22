// Supabase 연결 (구글 로그인 + DB)
// 받은 곳: Supabase 대시보드 → Connect (또는 Project Settings → API Keys)
// 이 두 값은 공개돼도 괜찮음 (보안은 supabase.sql의 규칙이 맡음) · secret / service_role 키는 절대 넣지 않기
// 불러오는 순서: Supabase 라이브러리(HTML) → 이 파일 (모두 defer · 맨 끝)

const SUPABASE_URL = 'https://여기에-프로젝트-주소.supabase.co';
const SUPABASE_KEY = '여기에-publishable-또는-anon-키';

const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);


// 구글 로그인: 페이지 전체가 구글 화면으로 갔다가 back 주소로 돌아옴
// (돌아온 뒤의 일은 게임 화면 settings.js의 afterLogin이 함)
async function googleLogin(back) {
  const { error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: back },
  });
  if (error) throw error;
}

// 지금 로그인한 사람 (안 했으면 null)
async function me() {
  const { data } = await sb.auth.getSession();
  return data.session ? data.session.user : null;
}

// 로그인했는지
async function loggedIn() {
  return !!(await me());
}

// 내 기록 { nickname, wins, losses, ties, pawn } · 처음 온 사람(닉네임을 아직 안 정함)은 null
async function loadRec() {
  const user = await me();
  if (!user) return null;
  const { data, error } = await sb.from('users')
    .select('nickname, wins, losses, ties, pawn')
    .eq('id', user.id)
    .maybeSingle();
  if (error) console.log('기록 불러오기 실패', error);
  return data;
}

// 로그인 결과를 설정 · 기록 칸(box)에 넣음
// 다시 온 사람: 저장된 닉네임 · 기록 / 처음 온 사람: 아직 없음(닉네임 정하기 창에서 만듦)
function applyLogin(box, rec) {
  box.user = rec ? { nickname: rec.nickname } : null;
  box.wins = rec ? rec.wins : 0;
  box.losses = rec ? rec.losses : 0;
  box.ties = rec ? rec.ties : 0;
  box.pawn = rec && rec.pawn ? rec.pawn : 'red';
}

// 처음 온 사람의 기록 만들기 (닉네임을 정할 때 한 번)
async function createUser(rec) {
  const user = await me();
  if (!user) return;
  const { error } = await sb.from('users').insert({ id: user.id, ...rec });
  if (error) console.log('기록 만들기 실패', error);
}

// 한 판 결과 더하기: 'win' · 'loss' · 'tie'
// 숫자를 통째로 보내지 않고 "+1"만 보냄 → 다른 기기에서 한 판이 덮어써지지 않음 (DB가 직접 더함)
async function addResult(kind) {
  const { error } = await sb.rpc('add_result', { kind: kind });
  if (error) console.log('기록 저장 실패', error);
}

// 닉네임 · 말 색 바꾸기 (예: { nickname: '라떼' } · { pawn: 'blue' })
async function saveField(fields) {
  const user = await me();
  if (!user) return;
  const { error } = await sb.from('users').update(fields).eq('id', user.id);
  if (error) console.log('저장 실패', error);
}

// 로그아웃
function googleLogout() {
  return sb.auth.signOut();
}


// 게임 화면이면 로그인 확인 시작 (메인 화면에는 afterLogin이 없음)
if (typeof afterLogin === 'function') afterLogin();
