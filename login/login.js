// โครงสร้างสคริปต์หน้า Login / Sign Up (เตรียมเชื่อมต่อ Supabase Auth ในขั้นถัดไป)
document.addEventListener('DOMContentLoaded', () => {
  const tabs = document.querySelectorAll('.auth-tab');
  const loginForm = document.getElementById('login-form');
  const signupForm = document.getElementById('signup-form');
  const feedback = document.getElementById('auth-feedback');

  function showFeedback(message) {
    feedback.textContent = message;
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

  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value.trim();
    showFeedback(`เตรียมข้อมูลเข้าสู่ระบบสำหรับ ${email} เรียบร้อย (พร้อมเชื่อมต่อ Supabase Auth)`);
  });

  signupForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('signup-name').value.trim();
    const address = document.getElementById('signup-address').value.trim();
    showFeedback(`บันทึกข้อมูลตัวอย่างของ ${name} (${address}) เรียบร้อย — พร้อมส่งเข้า Supabase customer_locations`);
  });
});
