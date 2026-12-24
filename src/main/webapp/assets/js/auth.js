/* 本地账号只为验证表单流程。不向任何服务器发送账号或密码。 */
(() => {
  'use strict';
  const {db, fieldError, params, destinations, returnPages, targetKeys, filterKeys} = App;
  if (App.user) {
    const target = App.role === 'student' ? App.pages + 'my-registration.jsp' : destinations[App.role];
    document.querySelector('.auth-body').innerHTML = `<h1 id="heading" class="marker">已登录集野</h1>
      <p class="limit">${App.esc(App.user.name)} · ${App.names[App.role]}</p>
      <div class="actions"><a class="btn primary" href="${target}">${App.role === 'student' ? '查看我的报名' : '进入工作台'} ${App.icon('right')}</a></div>`;
    return;
  }
  const form = document.getElementById('credentials');
  const signup = App.page === 'register';
  const link = document.getElementById('switch-auth');
  const next = params.get('next');
  const forwarded = new URLSearchParams();
  for (const k of ['event', 'next', ...targetKeys, ...filterKeys]) {
    if (params.has(k)) forwarded.set(k, params.get(k));
  }
  link.search = forwarded.toString();
  const error = document.createElement('p');
  error.className = 'field-error';
  error.setAttribute('role', 'alert');
  form.querySelector('.full').before(error);
  form.addEventListener('input', () => { error.textContent = ''; });
  const eye = document.getElementById('show-password');
  const hidePassword = () => {
    form.elements.password.type = 'password';
    eye.setAttribute('aria-pressed', 'false');
    eye.setAttribute('aria-label', '显示密码');
  };
  eye.addEventListener('click', () => {
    if (form.elements.password.type === 'text') return hidePassword();
    form.elements.password.type = 'text';
    eye.setAttribute('aria-pressed', 'true');
    eye.setAttribute('aria-label', '隐藏密码');
  });
  window.addEventListener('pagehide', () => {
    hidePassword();
    form.elements.password.value = '';
  });

  // 从活动详情进入时，左侧保留本次报名的活动。
  const event = db.events.find(e => e.id === Number(params.get('event')) && e.status === '已发布');
  if (event) {
    const pic = document.querySelector('.auth-picture img');
    pic.src = App.image(event);
    if (event.pic !== 0) pic.style.objectPosition = 'center';
    document.querySelector('.auth-stub strong').textContent = event.title;
    document.querySelector('.auth-stub span').textContent = event.club + '　·　' + event.place;
  }

  function destination(role) {
    if (returnPages.get(next) === role) {
      const query = new URLSearchParams();
      for (const k of targetKeys) if (params.has(k)) query.set(k, params.get(k));
      return App.pages + (next === 'mine' ? 'my-registration' : next) + '.jsp' + (query.size ? '?' + query : '');
    }
    if (role !== 'student' && role !== 'guest') return destinations[role];
    const query = new URLSearchParams();
    if (event) query.set('id', event.id);
    for (const k of filterKeys) if (params.has(k)) query.set(k, params.get(k));
    return (event ? App.pages + 'detail.jsp' : App.home) + (query.size ? '?' + query : '');
  }

  if (!signup) {
    document.getElementById('guest-path').href = destination('guest');
    const roles = form.elements.role;
    const hint = document.getElementById('role-hint');
    const descriptions = {
      student: next === 'leader-apply' ? '请先登录学生账号，继续办理负责人申请。' : '报名校园活动，查看报名与签到记录。',
      leader: '进入社团工作台，发布活动、管理名单与签到。',
      admin: '进入管理后台，审核活动、管理社团与用户。'
    };
    function describe() {
      hint.textContent = descriptions[roles.value];
      link.hidden = roles.value !== 'student';
      const apply = document.getElementById('apply-path');
      apply.hidden = roles.value !== 'leader';
      document.querySelector('.auth-links').style.justifyContent = link.hidden && apply.hidden ? 'flex-end' : '';
    }
    roles.value = returnPages.get(next) || 'student';
    form.addEventListener('change', e => { if (e.target.name === 'role') describe(); });
    window.addEventListener('pageshow', describe);
    describe();
  }

  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const {username, password, realName, studentNo} = form.elements;
    const submit = form.querySelector('button[type="submit"]');
    hidePassword();
    if (submit.disabled) return;
    for (const field of form.querySelectorAll('.field input')) {
      if (!field.value.trim()) return fieldError(field, '请填写' + field.labels[0].firstChild.textContent.trim() + '。');
    }
    const login = username.value.trim();
    const requestedRole = signup ? 'student' : form.elements.role.value;
    let account = db.users.find(u => u.username.toLowerCase() === login.toLowerCase());
    if (signup) {
      if (account) return fieldError(username, '该用户名已存在，请换一个。');
      if (db.users.some(u => u.no && u.no.toLowerCase() === studentNo.value.trim().toLowerCase())) {
        return fieldError(studentNo, '该学号已注册，可直接登录。');
      }
    } else if (!JiyeDemo.hasRole(account, requestedRole)) {
      error.textContent = '身份、用户名或密码不匹配，请检查后重试。';
      return;
    }
    if ((signup || account?.salt) && !window.crypto?.subtle) {
      return fieldError(password, '当前环境不支持账号校验，请使用 HTTPS 或在本机打开。');
    }
    submit.disabled = true;
    try {
      if (signup) {
        account = {
          id: App.nextId(db.users), username: login, name: realName.value.trim(), no: studentNo.value.trim(),
          role: 'student', active: true, ...await JiyeDemo.credentials(password.value)
        };
        db.users.push(account);
      } else {
        const correct = account.salt ? account.fingerprint === await JiyeDemo.fingerprint(password.value, account.salt)
          : password.value === 'demo1234';
        if (!correct) {
          error.textContent = '身份、用户名或密码不匹配，请检查后重试。';
          return;
        }
        if (!account.active) return fieldError(username, '账号已停用，请联系管理员。');
      }
      db.currentId = account.id;
      db.sessionRole = requestedRole;
      db.selectedClubId = null;
      if (App.save()) App.goto(destination(requestedRole), signup ? '注册成功，已登录学生账号' : '已登录 · ' + account.name);
    } catch {
      fieldError(password, '账号服务暂时不可用，请重试。');
    } finally {
      submit.disabled = false;
    }
  });
})();
