/* JSP 提供当前页面允许访问的数据。所有变更均通过同源请求提交给 Servlet。 */
(() => {
  'use strict';

  const db = JSON.parse(document.getElementById('page-data').textContent);
  const now = db.now;
  const { page, role: required } = document.body.dataset;
  const root = document.documentElement.dataset.contextPath + '/';
  const pages = root + 'pages/';
  const home = root + 'index.jsp';
  const params = new URLSearchParams(location.search);
  const user = db.user;
  const role = user ? db.sessionRole : 'guest';
  const isLeader = role === 'student' && user.isLeader;
  const clubs = isLeader ? db.clubs.filter(c => c.leaderId === user.id) : [];
  const club = clubs.find(c => c.id === db.selectedClubId) || clubs[0] || null;
  const categories = ['文艺','运动','学术','公益','户外'];
  const names = {guest: '游客', student: '注册学生', leader: '社团负责人', admin: '系统管理员'};
  // 白名单只包含受限页面，禁止通过 next 指向站外地址或其他角色工作台。
  const leaderPages = new Set(['leader', 'activity-form', 'club-activity', 'club-profile', 'participants']);
  const returnPages = new Map([
    ['mine', 'student'], ['my-registration', 'student'], ['leader-apply', 'student'],
    ['admin-applications', 'admin'],
    ...Array.from(leaderPages, k => [k, 'student']),
    ...['admin', 'admin-activities', 'admin-clubs', 'admin-users', 'admin-stats', 'review'].map(k => [k, 'admin'])
  ]);
  const filterKeys = ['q', 'cat', 'sort', 'feature', 'view', 'date', 'available'];
  const targetKeys = ['id', 'from', 'revision'];
  const loginParams = new URLSearchParams();
  if (required) loginParams.set('next', page);
  if (page === 'detail') loginParams.set('event', Number(params.get('id') || 1));
  const keys = required ? targetKeys : ['register', 'login'].includes(page) ? ['event', 'next', ...targetKeys, ...filterKeys] : filterKeys;
  for (const k of keys) if (params.has(k)) loginParams.set(k, params.get(k));
  const loginUrl = pages + 'login.jsp' + (loginParams.size ? '?' + loginParams : '');
  const destinations = {guest: home, student: home, admin: pages + 'admin.jsp'};
  const allowed = required === 'leader' ? Boolean(club) : !required || required === role;

  const esc = text => String(text ?? '').replace(/[&<>"']/g, ch =>
    ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]));
  const fmt = s => !s ? '—' :
    document.body.querySelector('.desk') ? s.slice(0,10) + ' ' + s.slice(11,16) :
    (s.slice(0,4) !== now.slice(0,4) ? s.slice(0,4) + ' 年 ' : '') +
    `${+s.slice(5,7)} 月 ${+s.slice(8,10)} 日  ${s.slice(11,16)}`;
  const count = e => Number(e.registered || 0);
  const stage = e => e.status !== '已发布' ? e.status :
    now >= e.end ? '已结束' : now >= e.start ? '进行中' : '已发布';
  const cover = cat => ({文艺: 1, 运动: 2, 学术: 4, 公益: 5, 户外: 6})[cat] ?? 0;
  const files = ['stargazing','music','basketball','photo','astronomy','service','outdoors'];
  const image = e => root + 'assets/images/' + (files[e.pic] || files[cover(e.cat)]) + '.webp';
  const pending = new Set();
  async function request(path, values = null, form = null) {
    const key = (values === null ? 'GET' : 'POST') + path;
    if (pending.has(key)) return null;
    pending.add(key);
    const control = form?.querySelector('button[type="submit"]');
    if (control) control.disabled = true;
    try {
      const options = { credentials:'same-origin', cache:'no-store', headers:{Accept:'application/json'} };
      if (values !== null) {
        options.method = 'POST';
        options.headers['X-CSRF-Token'] = db.csrf;
        options.body = new URLSearchParams(values);
      }
      const res = await fetch(root + path.replace(/^\//,''), options);
      if (!res.headers.get('Content-Type')?.includes('application/json')) {
        notify('服务没有返回数据，请刷新后核对操作结果。');
        return null;
      }
      const result = await res.json();
      if (!res.ok || !result.ok) {
        const field = result.field && form?.elements.namedItem(result.field);
        if (field && field.focus && !field.disabled && field.type !== 'hidden') fieldError(field, result.message);
        else notify(result.message || '操作失败，请刷新后重试。');
        if ((res.status === 401 && user) || (res.status === 403 && result.message?.includes('页面已过期'))) {
          setTimeout(() => location.reload(), 1300);
        }
        return null;
      }
      if (result.csrf) db.csrf = result.csrf;
      return result.data;
    } catch {
      notify('网络连接中断，请刷新页面核对结果后再操作。');
      return null;
    } finally {
      pending.delete(key);
      if (control) control.disabled = false;
    }
  }
  const post = (path, values = {}, form = null) => request(path, values, form);
  const read = path => request(path);
  const icons = {
    grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    list: 'M3 5h.5M3 12h.5M3 19h.5M8 5h13M8 12h13M8 19h13',
    music: 'M9 17V5l12-2v12M9 17a3 2.8 0 1 1-6 0 3 2.8 0 1 1 6 0ZM21 15a3 2.8 0 1 1-6 0 3 2.8 0 1 1 6 0Z',
    ball: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2v20M5.5 4.5a11 11 0 0 1 0 15M18.5 4.5a11 11 0 0 0 0 15',
    book: 'M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15',
    sprout: 'M12 21v-9M12 14C5 14 2.5 10 2 6c5 0 10 1 10 8zM12 12c0-6 4-9 10-9-1 6-4 9-10 9z',
    mountain: 'M1.5 19.5 8 7l3.5 6 5-10 6 16.5z',
    right:'M4 12h16m-7-7 7 7-7 7', left:'M20 12H4m7-7-7 7 7 7', up:'M5 19 19 5M7 5h12v12',
    clock:'M12 6v6l5 3M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
    pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0zM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0zM15 15l6 6',
    down:'m4 8 8 8 8-8', close:'M5 5l14 14M5 19 19 5', tick:'m4 13 5 5L20 6', plus:'M12 3v18M3 12h18',
    calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18',
    document:'M5 3h10l5 5v13H5zM14 3v6h6M8 13h8M8 17h5',
    building:'M3 21h18M5 21V6l7-3 7 3v15M9 10h.1m6 0h.1M9 14h.1m6 0h.1M12 21v-3',
    user:'M4 21v-2a8 6 0 0 1 16 0v2M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
    stats:'M3 3v18h18M8 16v-5m5 5V5m5 11V8'
  };
  function icon(name) {
    return `<svg class="${['right','up'].includes(name) ? 'forward' : ''}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${icons[name] || ''}"/></svg>`;
  }

  function go(url, message) {
    if (message) {
      try { sessionStorage.setItem('jiye.strata.flash', message); } catch { /* 导航不依赖消息存储 */ }
    }
    location.assign(url);
  }

  const toast = document.createElement('div');
  toast.id = 'toast';
  toast.setAttribute('role','status');
  document.body.append(toast);
  let timer;
  function notify(text) {
    clearTimeout(timer);
    (document.querySelector('dialog[open]') || document.body).append(toast);
    toast.textContent = text;
    timer = setTimeout(() => { toast.textContent = ''; }, 2600);
  }

  function modal(title, html, wide = false) {
    const node = document.createElement('dialog');
    if (wide) node.className = 'wide';
    node.setAttribute('aria-label', title);
    node.innerHTML = `<div class="modalhead"><h2>${esc(title)}</h2>
      <button class="x" type="button" aria-label="关闭">${icon('close')}</button></div>${html}`;
    node.querySelector('.x').addEventListener('click', () => node.close());
    node.addEventListener('close', () => {
      if (node.contains(toast)) document.body.append(toast);
      node.remove();
    }, {once:true});
    document.body.append(node);
    node.showModal();
    return node;
  }

  function close() {
    const dialogs = document.querySelectorAll('dialog[open]');
    dialogs[dialogs.length - 1]?.close();
  }

  function confirmAction({title, message, ok='确认', cancel='返回', danger=false}) {
    return new Promise(resolve => {
      const d = modal(title, `<p class="limit">${esc(message)}</p>
        <form method="dialog" class="actions">
          <button class="btn" value="cancel" autofocus>${esc(cancel)}</button>
          <button class="btn ${danger ? 'danger' : 'primary'}" value="ok">${esc(ok)}</button>
        </form>`);
      d.addEventListener('close', () => resolve(d.returnValue === 'ok'), {once:true});
    });
  }

  function fieldError(field, text) {
    const wrap = field.closest('.field') || field.parentElement;
    let error = wrap.querySelector('.field-error');
    if (!error) {
      error = document.createElement('span');
      error.className = 'field-error';
      error.setAttribute('role','alert');
      wrap.append(error);
    }
    error.textContent = text;
    field.setAttribute('aria-invalid','true');
    field.focus();
    field.addEventListener('input', () => {
      field.removeAttribute('aria-invalid');
      error.remove();
    }, {once:true});
  }

  function missing(message, back = home) {
    const node = document.querySelector('.desk-body') || document.getElementById('main');
    node.innerHTML = `<div class="notice"><h1>${esc(message)}</h1><a class="btn" href="${esc(back)}">${icon('left')} 返回</a></div>`;
  }

  function passwordDialog() {
    const d = modal('修改密码', `<form class="account-form" method="post">
      <label class="field">原密码<input name="previous" type="password" required maxlength="128" autocomplete="current-password"></label>
      <label class="field">新密码<input name="password" type="password" required minlength="8" maxlength="128" autocomplete="new-password" placeholder="至少 8 个字符"></label>
      <label class="field">确认新密码<input name="confirm" type="password" required autocomplete="new-password"></label>
      <div class="actions"><button type="submit" class="btn primary">保存并重新登录</button></div>
    </form>`);
    const form = d.querySelector('form');
    form.elements.previous.focus();
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const {previous, password, confirm} = form.elements;
      if (password.value !== confirm.value) return fieldError(confirm,'两次输入的新密码不一致。');
      if (await post('/account/password',{previous:previous.value,password:password.value},form))
        go(pages + 'login.jsp','密码已更新，请重新登录。');
    });
  }

  function header() {
    const top = document.getElementById('top');
    const glass = () => top.classList.toggle('scrolled', window.scrollY > 6);
    window.addEventListener('scroll', glass, {passive: true});
    glass();
    const target = role === 'admin' ? destinations.admin :
      role === 'guest' ? pages + 'login.jsp?next=mine' : pages + 'my-registration.jsp';
    const second = role === 'admin' ? '管理后台' : '我的报名';
    const active = 'class="active" aria-current="page"';
    top.innerHTML = `<div class="span" id="bar">
      <a class="logo" href="${home}" aria-label="集野首页"><img src="${root}assets/images/mark.svg" alt="">集野</a>
      <nav aria-label="主导航">
        <a href="${home}" ${['index','detail'].includes(page) ? active : ''}>发现活动</a>
        <a href="${target}" ${required === 'admin' || page === 'my-registration' ? active : ''}>${second}</a>
        ${role === 'student' ? `<a href="${pages}leader-apply.jsp" ${page === 'leader-apply' ? active : ''}>社团申请</a>` : ''}
        ${isLeader ? `<a href="${pages}leader.jsp" ${required === 'leader' ? active : ''}>社团工作台</a>` : ''}
      </nav>
      <div class="who">
        ${user ? `<button type="button" class="member" id="change-password" aria-label="修改密码" title="修改密码　${esc(user.name)} · ${names[role]}">
          <span class="monogram" aria-hidden="true">${esc([...user.name][0])}</span>
          <span class="member-name">${esc(user.name)}</span>
        </button><button class="btn" id="logout" data-endpoint="/logout">退出登录</button>` :
          page === 'login' ? `<a class="link" href="${home}">返回首页 ${icon('right')}</a>` :
          `<span class="visitor">${icon('user')} 游客</span><a class="btn primary" href="${esc(loginUrl)}">登录 ${icon('up')}</a>`}
      </div></div>`;
    top.querySelector('#change-password')?.addEventListener('click', passwordDialog);
    top.querySelector('#logout')?.addEventListener('click', async () => {
      if (await post('/logout')) go(home, '已退出登录');
    });
  }

  // 保持内容默认可见。在滚动接近视窗时只播放一次，键盘导航和减弱动效模式跳过入场。
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const onScreen = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      onScreen.unobserve(entry.target);
      if (!reduced.matches && !entry.target.matches(':focus-within')) {
        entry.target.classList.add('entering');
        const finished = event => {
          if (event.target !== entry.target || event.animationName !== 'reveal-item') return;
          entry.target.classList.remove('entering');
          entry.target.removeEventListener('animationend', finished);
          entry.target.removeEventListener('animationcancel', finished);
        };
        entry.target.addEventListener('animationend', finished);
        entry.target.addEventListener('animationcancel', finished);
      }
    }
  }, {rootMargin: '0px 0px 24px'});
  function reveal(items) {
    if (!onScreen || reduced.matches) return;
    for (const element of items) {
      if (element.getBoundingClientRect().top >= innerHeight) onScreen.observe(element);
    }
  }
  function unwatch(items) {
    if (onScreen) for (const element of items) onScreen.unobserve(element);
  }
  document.addEventListener('DOMContentLoaded', () => reveal(document.querySelectorAll('.reveal')));
  window.App = {
    db, user, role, club, clubs, allowed, page, params, now, names, root, home, pages, post, read, destinations,
    categories, cover, image, esc, icon, fmt, count, stage, modal, close, notify, fieldError, missing,
    confirm: confirmAction, goto: go, loginUrl, returnPages, leaderPages, filterKeys, targetKeys, reveal, unwatch, reduced
  };
  header();
  if (!allowed) {
    const main = document.getElementById('main');
    main.classList.remove('desk');
    const noClub = required === 'leader' && role === 'student';
    const message = noClub ? '可在「社团申请」提交建社或接任申请。' :
      user ? '当前账号是' + names[role] + '，无法访问此页面。' : '请先使用' + names[required === 'leader' ? 'student' : required] + '账号登录。';
    main.innerHTML = `<section class="notice"><h1>${noClub ? '暂未分配社团' : '需要' + names[required] + '身份'}</h1>
      <p>${message}</p>
      <div class="actions"><a href="${home}" class="btn">返回首页</a>
      ${user ? '' : `<a class="btn primary" href="${esc(loginUrl)}">去登录 ${icon('right')}</a>`}</div></section>`;
  }
  document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); });
  try {
    const message = sessionStorage.getItem('jiye.strata.flash');
    if (message) { sessionStorage.removeItem('jiye.strata.flash'); notify(message); }
  } catch { /* 私密模式可能禁用存储 */ }
  // 从浏览器的整页缓存返回时，重新确认会话和报名状态。
  window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
})();
