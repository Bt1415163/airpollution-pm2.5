// เชื่อมต่อ Supabase Auth และตาราง customer_locations
const SUPABASE_URL = 'https://tkwoeoncbabagqftlqqa.supabase.co';
const SUPABASE_KEY = 'sb_publishable_IkKQZtYR57sxmGpsXYDGGA_G4vFMrE5';
const supabaseClient = typeof window.supabase !== 'undefined'
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;

document.addEventListener('DOMContentLoaded', () => {
  const tabs = document.querySelectorAll('.auth-tab');
  const loginForm = document.getElementById('login-form');
  const signupForm = document.getElementById('signup-form');
  const feedback = document.getElementById('auth-feedback');

  function showFeedback(message, isError = false) {
    feedback.textContent = message;
    feedback.style.color = isError ? '#EF4444' : 'var(--lime)';
    feedback.style.borderColor = isError ? 'rgba(239, 68, 68, 0.4)' : 'rgba(212, 242, 104, 0.4)';
    feedback.style.background = isError ? 'rgba(239, 68, 68, 0.12)' : 'rgba(212, 242, 104, 0.12)';
    feedback.classList.add('show');
  }

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.tab;
      tabs.forEach((t) => {
        const active = t.dataset.tab === target;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', String(active));
      });
      loginForm.classList.toggle('hidden', target !== 'login');
      signupForm.classList.toggle('hidden', target !== 'signup');
      feedback.classList.remove('show');
    });
  });

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!supabaseClient) return showFeedback('ไม่สามารถโหลด Supabase SDK ได้', true);

    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    showFeedback('กำลังตรวจสอบข้อมูลเข้าสู่ระบบ...');

    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) {
      return showFeedback(`เข้าสู่ระบบไม่สำเร็จ: ${error.message}`, true);
    }

    showFeedback(`เข้าสู่ระบบสำเร็จ (${data.user.email}) กำลังพากลับหน้าหลัก...`);
    setTimeout(() => {
      window.location.href = '../index.html';
    }, 1000);
  });

  signupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!supabaseClient) return showFeedback('ไม่สามารถโหลด Supabase SDK ได้', true);

    const fullName = document.getElementById('signup-name').value.trim();
    const email = document.getElementById('signup-email').value.trim();
    const password = document.getElementById('signup-password').value;
    const addressText = document.getElementById('signup-address').value.trim();
    const region = document.getElementById('signup-region').value;

    showFeedback('กำลังสมัครสมาชิกและบันทึกพิกัด...');

    const { data, error } = await supabaseClient.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName, address_text: addressText, region } }
    });

    if (error) {
      return showFeedback(`สมัครสมาชิกไม่สำเร็จ: ${error.message}`, true);
    }

    if (data.user && data.session) {
      await supabaseClient.from('customer_locations').insert({
        user_id: data.user.id,
        full_name: fullName,
        address_text: addressText,
        region
      });
    }

    showFeedback('สมัครสมาชิกสำเร็จ! กรุณาตรวจสอบอีเมลเพื่อยืนยัน (หากระบบเปิดยืนยันอีเมล) หรือเข้าสู่ระบบได้เลย');
  });
});
