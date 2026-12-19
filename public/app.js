// 모든 페이지가 같이 쓰는 함수 모음

// ---------- Supabase 연결 ----------
// 공개용 주소와 공개 키(publishable key)만 둔다. 이 키는 브라우저에 보여도 되는 키이고,
// 누가 무엇을 할 수 있는지는 Supabase의 보안 규칙(RLS, supabase/schema.sql)이 정한다.
// 비밀 키(sb_secret_..., service_role)는 절대 여기에 넣지 않는다.
const SUPABASE_URL = "https://oqlkslvdgqbvwwenazxu.supabase.co";
const SUPABASE_KEY = "sb_publishable_KspZ6FMGvxgbyjYAdEPNCQ_U1hRscxo";

const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const IMAGE_BUCKET = "card-images";

// 카드 색: CSS 클래스 이름 → 화면에 보이는 이름
const CARD_COLORS = {
  butter: "노랑", peach: "살구", mint: "민트",
  sky: "하늘", lilac: "라벤더", paper: "흰색",
};

// 태그를 만든다. 글자는 textContent로 넣어서 HTML로 해석되지 않게 한다.
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function toast(message) {
  let box = document.querySelector(".toast");
  if (!box) box = document.body.appendChild(el("div", "toast"));
  box.textContent = message;
  box.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => box.classList.remove("show"), 2600);
}

// Supabase가 돌려준 오류를 화면에 보여 줄 한국어 문장으로 바꾼다
function friendlyError(error) {
  const text = (error && error.message) || String(error);
  if (/Invalid login credentials/i.test(text)) return "이메일 또는 비밀번호가 맞지 않습니다.";
  if (/already registered|already exists/i.test(text)) return "이미 가입된 이메일입니다. 로그인 탭에서 들어오세요.";
  if (/Password should be|weak/i.test(text)) return "비밀번호를 6자 이상으로 정해 주세요.";
  if (/invalid.*email|email.*invalid/i.test(text)) return "이메일 주소를 다시 확인해 주세요.";
  if (/Email not confirmed/i.test(text)) return "가입 확인 메일의 링크를 먼저 눌러 주세요.";
  if (/rate limit|too many/i.test(text)) return "요청이 너무 많습니다. 잠시 뒤에 다시 해 주세요.";
  if (/should be different/i.test(text)) return "이전과 다른 비밀번호로 정해 주세요.";
  if (/session missing|session_not_found|expired|invalid.*(token|flow)/i.test(text)) return "재설정 링크가 만료됐거나 이미 쓰였습니다. 비밀번호 찾기를 다시 해 주세요.";
  if (/Failed to fetch|NetworkError|network/i.test(text)) return "인터넷 연결을 확인해 주세요.";
  if (/exceeded the maximum allowed size|Payload too large/i.test(text)) return "사진이 너무 큽니다. 다른 사진을 골라 주세요.";
  return text;
}

// Supabase 응답에서 오류가 있으면 한국어 메시지로 던지고, 없으면 data를 돌려준다
function unwrap({ data, error }) {
  if (error) throw new Error(friendlyError(error));
  return data;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// ---------- 계정 ----------

// 이 함수들은 실패하면 화면에 그대로 보여 줄 한국어 메시지로 Error를 던진다
async function signUp(email, password) {
  email = email.trim().toLowerCase();
  if (password.length < 6) throw new Error("비밀번호를 6자 이상으로 정해 주세요.");
  const data = unwrap(await db.auth.signUp({ email, password }));
  // 이메일 확인을 켜 둔 프로젝트라면 세션이 없다 → 메일 확인이 먼저다
  if (!data.session) throw new Error("가입 확인 메일을 보냈습니다. 메일의 링크를 누른 뒤 로그인해 주세요.");
  return { id: data.user.id, email };
}

async function signIn(email, password) {
  email = email.trim().toLowerCase();
  const data = unwrap(await db.auth.signInWithPassword({ email, password }));
  return { id: data.user.id, email: data.user.email };
}

// 비밀번호 재설정 메일 보내기. 메일의 링크를 누르면 reset.html로 돌아온다
// (그 주소가 Supabase Redirect URLs에 있어야 한다)
async function sendPasswordReset(email) {
  email = email.trim().toLowerCase();
  const redirectTo = new URL("reset.html", location.href).href;
  unwrap(await db.auth.resetPasswordForEmail(email, { redirectTo }));
}

// 재설정 링크로 들어온(또는 로그인한) 사람의 비밀번호 바꾸기
async function updatePassword(password) {
  if (password.length < 6) throw new Error("비밀번호를 6자 이상으로 정해 주세요.");
  unwrap(await db.auth.updateUser({ password }));
}

async function signOut() {
  await db.auth.signOut();
}

// 로그인한 사람 { id, email }, 아니면 null
async function currentUser() {
  const { data } = await db.auth.getSession();
  const user = data.session?.user;
  return user ? { id: user.id, email: user.email } : null;
}

// ---------- 보드 ----------

// 내 보드, 최신순. 보드마다 card_count(카드 수)를 붙인다
async function listMyBoards(userId) {
  const rows = unwrap(await db.from("boards")
    .select("id, owner, title, description, created_at, cards(count)")
    .eq("owner", userId)
    .order("created_at", { ascending: false }));
  return rows.map(({ cards, ...b }) => ({ ...b, card_count: cards?.[0]?.count ?? 0 }));
}

async function createBoard({ title, description }) {
  const user = await currentUser();
  if (!user) throw new Error("로그인이 필요합니다");
  return unwrap(await db.from("boards")
    .insert({ owner: user.id, title, description: description || null })
    .select()
    .single());
}

async function getBoard(id) {
  if (!UUID_PATTERN.test(id)) return null;
  return unwrap(await db.from("boards").select("*").eq("id", id).maybeSingle());
}

// ---------- 카드 ----------

// ponytail: 최근 300장만 돌려준다. 더 필요하면 "더 보기" 페이지 나누기를 붙인다
async function listCards(boardId) {
  return unwrap(await db.from("cards")
    .select("*")
    .eq("board_id", boardId)
    .order("created_at", { ascending: false })
    .limit(300));
}

// image: 줄인 사진(JPEG Blob) 또는 null. 사진은 저장소의 "보드id/새id.jpg"에 올리고 경로만 카드에 적는다
async function addCard({ board_id, author_name, content, color, image }) {
  let image_path = null;
  if (image) {
    image_path = board_id + "/" + crypto.randomUUID() + ".jpg";
    unwrap(await db.storage.from(IMAGE_BUCKET).upload(image_path, image, { contentType: "image/jpeg" }));
  }
  return unwrap(await db.from("cards")
    .insert({ board_id, author_name, content, color, image_path })
    .select()
    .single());
}

function cardImageUrl(path) {
  return db.storage.from(IMAGE_BUCKET).getPublicUrl(path).data.publicUrl;
}

// 보드 주인만 지울 수 있다. 권한이 없으면 Supabase가 아무 줄도 지우지 않으므로 그걸로 알아챈다
async function deleteCard(id) {
  const rows = unwrap(await db.from("cards").delete().eq("id", id).select("id"));
  if (rows.length === 0) throw new Error("보드 주인만 지울 수 있습니다");
}

// 이 보드에 카드가 붙거나 지워지면 바로 알려 준다
// onStatus("on" | "off")로 실시간 연결 상태도 알려 준다
function watchCards(boardId, { onInsert, onDelete, onStatus }) {
  return db.channel("cards-" + boardId)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "cards", filter: "board_id=eq." + boardId },
      payload => onInsert(payload.new))
    // 지운 카드는 id만 온다. 다른 보드의 카드면 화면에 없으니 그냥 지나간다
    .on("postgres_changes", { event: "DELETE", schema: "public", table: "cards" },
      payload => onDelete(payload.old.id))
    .subscribe(status => onStatus(status === "SUBSCRIBED" ? "on" : "off"));
}

function boardLink(id) {
  return new URL("board.html?id=" + id, location.href).href;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast("링크를 복사했습니다");
  } catch {
    prompt("아래 링크를 복사하세요", text);
  }
}

function timeAgo(iso) {
  const sec = Math.round((new Date(iso) - Date.now()) / 1000);
  const rtf = new Intl.RelativeTimeFormat("ko", { numeric: "auto" });
  for (const [unit, size] of [["day", 86400], ["hour", 3600], ["minute", 60]]) {
    if (Math.abs(sec) >= size) return rtf.format(Math.round(sec / size), unit);
  }
  return "방금";
}
