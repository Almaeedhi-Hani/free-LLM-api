export const dynamic = 'force-dynamic';

const HTML = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>ارفع الفيديو</title>
<style>
  body{font-family:system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;background:#0b1020;color:#eef1ff;margin:0;padding:24px}
  main{max-width:520px;margin:8vh auto;background:#141b33;border:1px solid #2a3560;border-radius:20px;padding:28px;text-align:center}
  h1{font-size:24px;margin:0 0 20px}
  input[type=file]{width:100%;box-sizing:border-box;background:#0b1020;color:#eef1ff;border:1px dashed #4a5aa0;border-radius:14px;padding:22px 12px;font:inherit}
  button{width:100%;margin-top:16px;background:#6d4bd8;color:#fff;border:0;border-radius:999px;padding:16px;font:inherit;font-size:18px;font-weight:700;cursor:pointer}
  button:disabled{opacity:.5}
  #out{margin-top:18px;font-size:20px;font-weight:700}
  .ok{color:#5ee0a0}.err{color:#ff8f8f}
</style>
</head>
<body>
<main>
  <h1>ارفع الفيديو</h1>
  <form id="f">
    <input name="video" type="file" accept="video/mp4" required>
    <button id="b" type="submit">إرسال</button>
  </form>
  <div id="out"></div>
</main>
<script>
const f=document.getElementById('f'),b=document.getElementById('b'),out=document.getElementById('out');
const k=new URLSearchParams(location.search).get('k')||'';
f.addEventListener('submit',async(e)=>{
  e.preventDefault(); b.disabled=true; out.className=''; out.textContent='جارٍ الرفع…';
  try{
    const fd=new FormData(f); fd.append('token',k);
    const r=await fetch('/api/wakeelak/bridge/upload',{method:'POST',body:fd});
    if(r.ok){out.className='ok';out.textContent='وصل ✓';f.reset();}
    else{out.className='err';out.textContent='ما وصل، حاول مرة ثانية';}
  }catch(err){out.className='err';out.textContent='ما وصل، حاول مرة ثانية';}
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
