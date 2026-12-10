import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const RESEND_KEY = Deno.env.get("RESEND_API_KEY");
    const FROM_EMAIL = Deno.env.get("FROM_EMAIL");
    const db = createClient(SUPABASE_URL, SERVICE_KEY);
    const body = await req.json();
    const action = body.action;

    if (action === "create") {
      const email = String(body.email ?? "").trim().toLowerCase();
      const message = String(body.message ?? "").trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "กรุณากรอกอีเมลให้ถูกต้อง" }, 400);
      if (message.length < 10 || message.length > 1200) return json({ error: "ข้อความต้องมีความยาว 10–1,200 ตัวอักษร" }, 400);
      const { data, error } = await db.from("capsules").insert({ author_email: email, message }).select("id").single();
      if (error) throw error;
      return json({ id: data.id });
    }

    if (action === "random") {
      const { data, error } = await db.rpc("claim_random_capsule");
      if (error) throw error;
      if (!data?.length) return json({ error: "ตอนนี้ยังไม่มีข้อความที่พร้อมเปิด ลองกลับมาใหม่อีกครั้งนะ" }, 404);
      return json({ id: data[0].capsule_id, message: data[0].capsule_message });
    }

    if (action === "reply") {
      const id = String(body.id ?? "");
      const reply = String(body.reply ?? "").trim();
      if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "ไม่พบข้อความนี้" }, 400);
      if (reply.length < 2 || reply.length > 1200) return json({ error: "คำตอบต้องมีความยาว 2–1,200 ตัวอักษร" }, 400);

      const { data: capsule, error: findError } = await db.from("capsules")
        .select("id,author_email,message,status").eq("id", id).eq("status", "claimed").single();
      if (findError || !capsule) return json({ error: "ข้อความนี้ถูกตอบไปแล้วหรือไม่พร้อมใช้งาน" }, 404);

      const { data: updated, error: updateError } = await db.from("capsules")
        .update({ reply, replied_at: new Date().toISOString(), status: "replied" })
        .eq("id", id).eq("status", "claimed").select("id").maybeSingle();
      if (updateError) throw updateError;
      if (!updated) return json({ error: "มีคนตอบข้อความนี้ไปก่อนแล้ว" }, 409);

      if (!RESEND_KEY || !FROM_EMAIL) {
        return json({ delivered: false, warning: "บันทึกคำตอบแล้ว แต่ระบบอีเมลยังไม่ได้ตั้งค่า" });
      }

      const emailResponse = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { "Authorization": `Bearer ${RESEND_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: FROM_EMAIL,
          to: [capsule.author_email],
          subject: "มีคนตอบกลับ Time Capsule ของคุณ ✦",
          html: `<div style="font-family:Arial,sans-serif;line-height:1.8;color:#24213b;max-width:600px;margin:auto"><h2>มีข้อความเดินทางกลับมาหาคุณ ✦</h2><p>ข้อความต้นฉบับของคุณ:</p><blockquote style="border-left:3px solid #a78bfa;padding:10px 16px;background:#f7f5ff">${escapeHtml(capsule.message)}</blockquote><p>คำตอบจากใครบางคน:</p><blockquote style="border-left:3px solid #d69acb;padding:10px 16px;background:#fff7fc">${escapeHtml(reply)}</blockquote><p style="color:#777;font-size:12px">AFTER THE LAST LIGHT — Somewhere between strangers and stars.</p></div>`,
        }),
      });
      if (!emailResponse.ok) {
        const detail = await emailResponse.text();
        console.error("Resend error", detail);
        return json({ delivered: false, warning: "บันทึกคำตอบแล้ว แต่ส่งอีเมลไม่สำเร็จ กรุณาตรวจสอบการตั้งค่าอีเมล" });
      }
      return json({ delivered: true });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (error) {
    console.error(error);
    return json({ error: "ระบบขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้ง" }, 500);
  }
});

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]!));
}