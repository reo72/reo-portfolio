"use strict";
(async () => {
  let config;
  try {
    const response = await fetch('/api/config', {signal:AbortSignal.timeout(10000)});
    if (!response.ok) return;
    config = await response.json();
  } catch { return; }
  if (config.analyticsToken && /^[a-f0-9]{32}$/i.test(config.analyticsToken)) {
    const analytics = document.createElement('script');
    analytics.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    analytics.defer = true;
    analytics.dataset.cfBeacon = JSON.stringify({token:config.analyticsToken});
    document.head.append(analytics);
  }
  if (!config.contactEnabled || !config.siteKey) return;
  const form = document.getElementById('contact-form');
  const status = document.getElementById('form-status');
  const button = form.querySelector('button[type=submit]');
  let widget, token = '', busy = false, complete = false;
  document.getElementById('contact-form-area').hidden = false;
  const update = () => { button.disabled = busy || complete || !token; };
  const reset = () => { token = ''; update(); if (widget !== undefined) window.turnstile.reset(widget); };
  const failed = () => { token = ''; update(); status.textContent = '認証を読み込めませんでした。下のメール窓口をご利用ください。'; };
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || complete || !token || !form.reportValidity()) return;
    busy = true; update(); status.textContent = '送信しています…';
    const values = new FormData(form);
    try {
      const response = await fetch('/api/contact', {
        method:'POST', headers:{'Content-Type':'application/json'}, signal:AbortSignal.timeout(30000),
        body:JSON.stringify({name:values.get('name'),email:values.get('email'),message:values.get('message'),website:values.get('website'),consent:values.get('consent') === 'on',token})
      });
      const result = await response.json();
      if (!response.ok || result.ok !== true) throw new Error(result.error || '受付を確認できませんでした。下のメール窓口をご利用ください。');
      complete = true;
      form.reset();
      form.querySelectorAll('input,textarea').forEach(input => { input.disabled = true; });
      status.textContent = 'お問い合わせを受け付けました。ご記入いただいたメールアドレスへ返信します。';
      button.textContent = '受付済み';
      document.getElementById('turnstile-widget').hidden = true;
    } catch (error) {
      status.textContent = error.name === 'TimeoutError' || error instanceof TypeError ? '通信が完了せず受付を確認できませんでした。入力内容を控え、少し待つかメールでお問い合わせください。' : error.message;
      reset();
    } finally { busy = false; update(); status.focus(); }
  });
  const script = document.createElement('script');
  script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  script.async = true;
  script.onerror = failed;
  script.onload = () => {
    try {
      widget = window.turnstile.render('#turnstile-widget', {
        sitekey:config.siteKey,action:'contact',theme:'dark',size:'flexible',
        callback:value => { token = value; if (!busy && !complete) status.textContent = ''; update(); },
        'expired-callback':() => { token = ''; update(); },
        'error-callback':failed
      });
    } catch { failed(); }
  };
  document.head.append(script);
})();
