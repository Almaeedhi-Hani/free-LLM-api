export const dynamic = 'force-dynamic';

const HTML = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>جسر تسليم وكيلك الذكي</title>
<style>
  body{font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;background:#0b1020;color:#eef1ff;margin:0;padding:24px}
  main{max-width:640px;margin:0 auto;background:#141b33;border:1px solid #2a3560;border-radius:20px;padding:24px}
  h1{font-size:22px;margin:0 0 6px} p{color:#aab4d8;line-height:1.8;margin:0 0 18px}
  label{display:block;margin:14px 0 6px;font-weight:600}
  input,textarea{width:100%;box-sizing:border-box;background:#0b1020;color:#eef1ff;border:1px solid #2a3560;border-radius:12px;padding:12px;font:inherit}
  textarea{min-height:90px;resize:vertical}
  button{width:100%;margin-top:20px;background:#6d4bd8;color:#fff;border:0;border-radius:999px;padding:14px;font:inherit;font-weight:700;cursor:pointer}
  button:disabled{opacity:.5}
  #out{white-space:pre-wrap;margin-top:16px;line-height:1.8}
  .ok{color:#5ee0a0}.err{color:#ff8f8f}
</style>
</head>
<body>
<main>
  <h1>جسر تسليم وكيلك الذكي</h1>
  <p>ارفع الفيديو الجاهز وبياناته هنا، وسيستلمه Muse للمراجعة والنشر بعد موافقة هاني. الحد الأقصى للفيديو 40MB والغلاف 5MB.</p>
  <form id="f">
    <label>رمز التسليم</label>
    <input name="token" type="password" required autocomplete="off">
    <label>اسم الأداة</label>
    <input name="tool" required maxlength="200" placeholder="مثال: ccusage — رواتب">
    <label>الفيديو MP4</label>
    <input name="video" type="file" accept="video/mp4" required>
    <label>الغلاف (اختياري)</label>
    <input name="cover" type="file" accept="image/jpeg,image/png">
    <label>الكابشن الجاهز</label>
    <textarea name="caption" maxlength="4000"></textarea>
    <label>نص التعليق الصوتي</label>
    <textarea name="voiceover" maxlength="8000"></textarea>
    <label>تقرير فحص الفريمات وأي قصور</label>
    <textarea name="report" maxlength="16000"></textarea>
    <button id="b" type="submit">تسليم الفيديو</button>
  </form>
  <div id="out"></div>
</main>
<script>
const f=document.getElementById('f'),b=document.getElementById('b'),out=document.getElementById('out');
f.addEventListener('submit',async(e)=>{
  e.preventDefault(); b.disabled=true; out.className=''; out.textContent='جارٍ الرفع… قد يأخذ وقتًا حسب حجم الفيديو.';
  try{
    const r=await fetch('/api/wakeelak/bridge/upload',{method:'POST',body:new FormData(f)});
    const d=await r.json().catch(()=>({}));
    if(r.ok&&d.ok){out.className='ok';out.textContent='تم التسليم بنجاح. رقم التسليم: '+d.delivery.id+' — سيستلمه Muse للمراجعة.';f.reset();}
    else{out.className='err';out.textContent='فشل الرفع: '+(d.error||('HTTP '+r.status));}
  }catch(err){out.className='err';out.textContent='فشل الاتصال بالخادم، حاول مرة أخرى.';}
  b.disabled=false;
});
</script>
</body>
</html>`;

export async function GET() {
  return new Response(HTML, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
