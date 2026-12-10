const cfg = window.APP_CONFIG || {};
const configured = cfg.SUPABASE_URL?.startsWith("https://") && cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_ANON_KEY.includes("YOUR_");
const supabaseClient = configured ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
const $ = (id) => document.getElementById(id);
let activeCapsuleId = null;

function showPanel(name) {
  ["write-panel","receive-panel"].forEach(id => $(id).classList.add("hidden"));
  $(name + "-panel").classList.remove("hidden");
  $(name + "-panel").scrollIntoView({behavior:"smooth",block:"center"});
}
document.querySelectorAll("[data-go]").forEach(btn => btn.addEventListener("click", () => showPanel(btn.dataset.go)));
$("message").addEventListener("input", () => $("count").textContent = `${$("message").value.length} / 1200`);

function setupWarning() {
  if (!configured) {
    const warning = document.createElement("div");
    warning.className = "notice";
    warning.style.cssText = "max-width:650px;margin:-35px auto 50px;text-align:center";
    warning.textContent = "โหมดตัวอย่าง: หน้าตาและการโต้ตอบพร้อมแล้ว แต่ยังไม่ได้เชื่อมฐานข้อมูลและระบบอีเมล กรุณาตั้งค่า Supabase ตาม README ก่อนใช้งานจริง";
    document.querySelector("main").insertBefore(warning, document.querySelector(".how"));
  }
}
setupWarning();

async function api(action, payload={}) {
  if (!supabaseClient) throw new Error("เว็บไซต์ยังไม่ได้ตั้งค่า Supabase กรุณาทำตามขั้นตอนใน README");
  const { data, error } = await supabaseClient.functions.invoke("capsule-api", { body: { action, ...payload } });
  if (error) throw new Error(error.message || "เชื่อมต่อระบบไม่สำเร็จ");
  if (data?.error) throw new Error(data.error);
  return data;
}
function setNotice(id, message) { $(id).textContent = message; $(id).classList.remove("hidden"); }

$("write-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const button = e.submitter; button.disabled = true; button.textContent = "กำลังส่ง...";
  try {
    const result = await api("create", { email: $("email").value.trim(), message: $("message").value.trim() });
    $("write-form").classList.add("hidden");
    setNotice("write-result", "✦ ข้อความของคุณออกเดินทางแล้ว! รหัส Time Capsule: " + result.id + " เมื่อมีคนตอบกลับ เราจะส่งคำตอบไปยัง Gmail ที่คุณให้ไว้");
  } catch (err) { setNotice("write-result", "ยังส่งไม่ได้: " + err.message); }
  finally { button.disabled = false; button.textContent = "ส่งข้อความออกไป ✦"; }
});

$("open-capsule").addEventListener("click", async () => {
  const button = $("open-capsule"); button.disabled = true; button.textContent = "กำลังค้นหาข้อความ...";
  $("capsule-result").classList.add("hidden"); $("reply-form").classList.add("hidden"); $("reply-result").classList.add("hidden");
  try {
    const result = await api("random");
    activeCapsuleId = result.id;
    $("capsule-result").textContent = result.message;
    $("capsule-result").classList.remove("hidden");
    $("reply-form").classList.remove("hidden");
  } catch (err) { setNotice("reply-result", err.message); }
  finally { button.disabled = false; button.textContent = "สุ่มข้อความอีกครั้ง ✧"; }
});

$("reply-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!activeCapsuleId) return;
  const button = e.submitter; button.disabled = true; button.textContent = "กำลังส่งคำตอบ...";
  try {
    const result = await api("reply", { id: activeCapsuleId, reply: $("reply").value.trim() });
    $("reply-form").classList.add("hidden");
    if (result.delivered) {
      setNotice("reply-result", "♡ ส่งคำตอบและอีเมลถึงผู้เขียนแล้ว ขอบคุณที่ส่งต่อความรู้สึกดี ๆ");
    } else {
      setNotice("reply-result", "บันทึกคำตอบแล้ว แต่ยังส่งอีเมลไม่สำเร็จ: " + (result.warning || "กรุณาตรวจสอบการตั้งค่า Resend"));
    }
  } catch (err) { setNotice("reply-result", "ส่งคำตอบไม่สำเร็จ: " + err.message); }
  finally { button.disabled = false; button.textContent = "ส่งคำตอบกลับ ↗"; }
});