/* 社团与账号维护。只有管理员可读写这些目录。 */
(() => {
  'use strict';
  if (!App.allowed) return;

  const {db, esc, names, status, fieldError} = App;
  const isClub = App.page === 'admin-clubs';
  const label = isClub ? '社团' : '用户';
  let records = isClub ? db.clubs : db.users;
  const path = isClub ? '/admin/clubs' : '/admin/users';
  const filters = document.getElementById('filters');
  const fields = filters.elements;
  const list = document.getElementById('directory');
  const headers = isClub
    ? ['社团名称', '类别', '负责人', '活动数', '状态', '操作']
    : ['姓名', '用户名', '学号', '角色', '状态', '操作'];
  const leader = id => db.users.find(u => u.id === id);
  const activeLeader = (u, club = null) => u?.active &&
    (u.role === 'leader' || (club?.leaderId === u.id && u.role === 'student'));
  const managed = id => db.clubs.filter(c => c.leaderId === id);
  const normalized = text => String(text || '').trim().toLowerCase();

  function addCategories(select) {
    for (const cat of App.categories) select.add(new Option(cat, cat));
  }

  function addLeaders(select, exceptId, club) {
    for (const u of db.users) {
      if (activeLeader(u, club) && u.id !== exceptId) {
        select.add(new Option(`${u.name}（${u.username}）`, String(u.id)));
      }
    }
  }

  function matches(entry) {
    if (fields.status.value && entry.active !== (fields.status.value === 'active')) return false;
    const q = normalized(fields.q.value);
    if (isClub) {
      if (fields.category.value && fields.category.value !== entry.cat) return false;
      const owner = leader(entry.leaderId);
      return [entry.name, owner?.name, owner?.username].some(v => normalized(v).includes(q));
    }
    if (fields.role.value && entry.role !== fields.role.value && !(fields.role.value==='leader' && managed(entry.id).length)) return false;
    return [entry.name, entry.username, entry.no].some(v => normalized(v).includes(q));
  }

  function row(entry) {
    const ownAccount = !isClub && entry.id === App.user.id;
    const action = entry.active ? '停用' : '启用';
    const change = ownAccount ? '<span class="hint">当前账号</span>' :
      `<button type="button" class="link ${entry.active ? 'warn' : ''}" data-toggle>${action}</button>`;
    const buttons = `<div class="desk-controls" data-id="${entry.id}">
      <button type="button" class="link" data-edit>编辑</button>${change}
    </div>`;
    const values = isClub
      ? [esc(entry.name), esc(entry.cat), esc(leader(entry.leaderId)?.name || '待分配'),
          String(entry.activityCount)]
      : [esc(entry.name), esc(entry.username), esc(entry.no || '—'),
        esc(names[entry.role]) + (entry.role === 'student' && managed(entry.id).length
          ? '<span class="hint">兼社团负责人</span>' : '')];
    return [...values, status(entry.active ? '已启用' : '已停用'), buttons];
  }

  function render() {
    const noLeader = isClub && !db.users.some(u => activeLeader(u));
    const message = !records.length && isClub ?
      (noLeader ? '请先在用户管理中新增一名社团负责人。' : '暂无社团，可点击右上角新增社团。') :
      `没有符合条件的${label}，请调整或清除筛选。`;
    App.table(list, headers, records.filter(matches).map(row), message);
    if (isClub) {
      document.getElementById('add-entry').disabled = noLeader;
      if (noLeader && !records.length) {
        const link = document.createElement('a');
        link.href = App.pages + 'admin-users.jsp';
        link.className = 'link';
        link.textContent = '前往用户管理';
        list.querySelector('.desk-empty').append(link);
      }
    }
  }

  async function save(body, entry, message, form = null) {
    const data = await App.post(path, {...body,id:entry?.id ?? '',version:entry?.version ?? ''},form);
    if (!data) return;
    const next = await App.read(path);
    if (!next) return location.reload();
    Object.assign(db,next);
    records = isClub ? db.clubs : db.users;
    entry = records.find(item => item.id === data.id);
    if (!entry) return location.reload();
    if (!matches(entry)) filters.reset();
    App.close();
    if (!isClub && entry.id === App.user.id) {
      // 重新加载页头中的当前姓名。
      App.goto(App.pages + 'admin-users.jsp', message);
      return;
    }
    render();
    App.notify(message);
    const button = list.querySelector(`[data-id="${entry.id}"] [data-edit]`);
    (button || fields.q).focus({preventScroll: true});
  }

  function saveClub(form, entry) {
    const f = form.elements;
    const name = f.name.value.trim();
    const leaderId = Number(f.leaderId.value);
    if (!name) return fieldError(f.name, '请输入社团名称。');
    if (db.clubs.some(c => c !== entry && normalized(c.name) === normalized(name))) {
      return fieldError(f.name, '社团名称已存在，请使用其他名称。');
    }
    if (!activeLeader(leader(leaderId), entry)) {
      return fieldError(f.leaderId, '请选择已启用的社团负责人。');
    }
    return {
      name, leaderId, cat: f.category.value,
      desc: f.description.value.trim(), contact: f.contact.value.trim()
    };
  }

  function saveUser(form, entry) {
    const f = form.elements;
    const username = f.username.value.trim();
    const name = f.realName.value.trim();
    const role = f.role.value;
    const no = role === 'student' ? f.studentNo.value.trim() : '';
    const duplicate = (key, value) => db.users.some(u =>
      u !== entry && normalized(u[key]) === normalized(value));
    if (!username) return fieldError(f.username, '请输入用户名。');
    if (duplicate('username', username)) return fieldError(f.username, '该用户名已被使用。');
    if (!name) return fieldError(f.realName, '请输入姓名。');
    if (role === 'student' && !no) return fieldError(f.studentNo, '请填写学生学号。');
    if (no && duplicate('no', no)) return fieldError(f.studentNo, '该学号已有对应账号。');
    return {username, name, role, no};
  }

  function prepareClub(form, entry) {
    const f = form.elements;
    addCategories(f.category);
    addLeaders(f.leaderId, null, entry);
    if (entry) {
      f.name.value = entry.name;
      f.category.value = entry.cat;
      f.leaderId.value = entry.leaderId;
      f.contact.value = entry.contact;
      f.description.value = entry.desc;
    }
    f.name.focus();
  }

  function prepareUser(form, entry) {
    const f = form.elements;
    if (entry) {
      const note = form.querySelector('[data-account-note]');
      f.password.disabled = true;
      f.password.closest('.field').hidden = true;
      const hasHistory = Boolean(entry.hasHistory);
      const hasClubs = managed(entry.id).length > 0;
      f.username.value = entry.username;
      f.realName.value = entry.name;
      f.role.value = entry.role;
      f.role.disabled = entry.id === App.user.id || hasHistory || hasClubs;
      f.studentNo.value = entry.no;
      f.studentNo.readOnly = Boolean(entry.no);
      const tips = [];
      if (entry.id === App.user.id) tips.push('无法修改当前登录账号的角色。');
      else if (hasHistory) tips.push('有报名记录的学生保留原角色。');
      else if (hasClubs) tips.push('请先在社团管理中移交负责的社团，再更改角色。');
      if (entry.no) tips.push('学号已绑定，不可修改。');
      note.textContent = tips.join('');
      note.hidden = !tips.length;
    }
    function syncStudentField() {
      const show = f.role.value === 'student';
      f.studentNo.closest('.field').hidden = !show;
      f.studentNo.required = show;
      f.studentNo.disabled = !show;
    }
    syncStudentField();
    f.role.addEventListener('change', syncStudentField);
    (entry ? f.realName : f.username).focus();
  }

  function edit(entry) {
    const title = (entry ? '编辑' : '新增') + label;
    const modal = App.modal(title, document.getElementById('editor').innerHTML, true);
    const form = modal.querySelector('form');
    form.elements.id.value = entry?.id ?? '';
    form.querySelector('[data-cancel]').addEventListener('click', App.close);
    if (isClub) prepareClub(form, entry);
    else prepareUser(form, entry);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const values = isClub ? saveClub(form, entry) : saveUser(form, entry);
      if (!values) return;
      if (!isClub && !entry) {
        const password = form.elements.password;
        if (!password.value.trim()) return fieldError(password, '请设置初始密码。');
        if (password.value.length < 8) return fieldError(password,'初始密码至少需要 8 个字符。');
        values.password = password.value;
      }
      if (entry && isClub && entry.leaderId !== values.leaderId) {
        const ok = await App.confirm({
          title: '更换社团负责人？',
          message: `确认将「${values.name}」交给${leader(values.leaderId).name}？原负责人将无法再管理该社团的活动和名单。`,
          ok: '确认更换'
        });
        if (!ok) return;
      }
      if (entry && !isClub && entry.role !== values.role) {
        const ok = await App.confirm({
          title: '更改账号角色？',
          message: `确认将${entry.name}的权限从${names[entry.role]}改为${names[values.role]}？`,
          ok: '确认更改'
        });
        if (!ok) return;
      }

      const body = isClub
        ? {name:values.name,category:values.cat,description:values.desc,contact:values.contact,leaderId:values.leaderId}
        : {username:values.username,realName:values.name,studentNo:values.no,role:values.role};
      if (values.password) body.password=values.password;
      await save({...body,action:'save'},entry,label+'资料已保存',form);
    });
  }

  function transfer(user, clubs) {
    const modal = App.modal('移交社团并停用账号？', document.getElementById('transfer').innerHTML);
    const form = modal.querySelector('form');
    const select = form.elements.leaderId;
    addLeaders(select, user.id);
    const clubNames = clubs.map(c => c.name).join('、');
    const hint = select.options.length > 1
      ? '请选择接替人。移交后，该账号将无法登录。'
      : '没有可用的接替人，请先新增或启用其他社团负责人。';
    form.querySelector('[data-managed]').textContent = `${user.name}负责${clubNames}。${hint}`;
    form.querySelector('[type="submit"]').disabled = select.options.length === 1;
    form.querySelector('[data-cancel]').addEventListener('click', App.close);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const id = Number(select.value);
      if (id === user.id || !activeLeader(leader(id))) {
        return fieldError(select, '请选择其他已启用的负责人。');
      }
      save({action:'status',status:'INACTIVE',replacementId:id},user,'社团已移交，账号已停用',form);
    });
  }

  async function toggle(entry) {
    if (!isClub && entry.id === App.user.id) return;
    if (!isClub && entry.active) {
      const clubs = managed(entry.id);
      if (clubs.length) return transfer(entry, clubs);
    }
    const action = entry.active ? '停用' : '启用';
    const message = isClub
      ? entry.active
        ? '停用后暂停新建、提交、发布和接收新报名，保留历史资料、名单和签到。'
        : '启用后可继续管理活动，在报名期内接收新报名。'
      : entry.active
        ? '停用后该用户将无法登录。原有报名和签到记录仍会保留。'
        : '启用后该用户可重新登录并使用所属角色的功能。';
    const ok = await App.confirm({
      title: `确认${action}「${entry.name}」？`, message,
      ok: '确认' + action, danger: entry.active
    });
    if (!ok) return;
    await save({action:'status',status:entry.active?'INACTIVE':'ACTIVE'},entry,label+'已'+action);
  }

  if (isClub) addCategories(fields.category);
  filters.addEventListener('input', render);
  filters.addEventListener('submit', e => { e.preventDefault(); render(); });
  document.getElementById('clear-filters').addEventListener('click', () => {
    filters.reset();
    render();
    fields.q.focus();
  });
  document.getElementById('add-entry').addEventListener('click', () => edit());
  list.addEventListener('click', event => {
    const button = event.target.closest('button[data-edit],button[data-toggle]');
    if (!button) return;
    const id = Number(button.closest('[data-id]').dataset.id);
    const entry = records.find(row => row.id === id);
    if (!entry) return;
    if (button.hasAttribute('data-edit')) edit(entry);
    else toggle(entry);
  });
  render();
})();
