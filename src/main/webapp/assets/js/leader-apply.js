/* 学生端仅展示当前账号的任职申请。提交与审批规则由 leadership.js 共享。 */
(() => {
  'use strict';
  if (!App.allowed) return;
  const { user, db, esc, fmt, notify, fieldError } = App;
  const form = document.getElementById('leader-request');
  const {kind, clubId, clubName, category, contact, description, reason, plan} = form.elements;
  const proposal = document.getElementById('proposal');
  const kindNote = document.getElementById('kind-note');
  const submit = form.querySelector('[type=submit]');
  for (const name of App.categories) category.add(new Option(name, name));
  const result = document.getElementById('request-result');
  const error = document.getElementById('apply-error');
  const cancel = document.getElementById('cancel-edit');
  const title = document.getElementById('application-title');
  const steps = document.querySelectorAll('.apply-guide li');
  const history = document.getElementById('request-history');
  document.getElementById('applicant-name').textContent = user.name + '　' + user.no;

  function syncKind() {
    const create = kind.value === 'create';
    const noClubs = clubId.options.length < 2;
    proposal.hidden = proposal.disabled = !create;
    clubId.closest('.field').hidden = create || noClubs;
    clubId.disabled = create || noClubs;
    submit.disabled = !create && noClubs;
    kindNote.textContent = create ? '管理员审核通过后，系统将创建社团并由你担任负责人。' :
      noClubs ? '暂无可接任的社团。你可以选择「创建新社团」提交申请。' :
        '管理员审核通过后，你将接替原负责人管理该社团。';
  }
  form.querySelector('.apply-kind').addEventListener('change', syncKind);
  function count(field) {
    document.getElementById(field.id + '-count').textContent = field.value.length + ' / ' + field.maxLength;
  }
  for (const field of [reason, plan]) field.addEventListener('input', () => count(field));

  function badge(state) {
    const tone = {'待审核':'warm', '已通过':'open', '已启用':'open', '已驳回':'declined'}[state] || '';
    return `<span class="status ${tone}">${esc(state)}</span>`;
  }
  function feedback(entry) {
    if (!entry.reviewedAt && !entry.comment) return '';
    return `<div class="apply-comment">
      <div class="hint">审核意见　${esc(entry.reviewerName || '')}　${esc(fmt(entry.reviewedAt))}</div>
      <p>${esc(entry.comment || '无补充意见')}</p>
    </div>`;
  }
  function contents(entry) {
    const details = entry.kind === 'create' ? `<dt>社团类别</dt><dd>${esc(entry.category)}</dd>
      <dt>社团简介</dt><dd>${esc(entry.description)}</dd>
      <dt>联系方式</dt><dd>${esc(entry.contact || '未填写')}</dd>` : '';
    return `<dl class="apply-copy">${details}
      <dt>申请理由</dt><dd>${esc(entry.reason)}</dd>
      <dt>工作计划</dt><dd>${esc(entry.plan)}</dd></dl>`;
  }
  function summary(entry) {
    return `<span>${entry.kind === 'create' ? '创建' : '接任'}「${esc(entry.clubName)}」</span> ${badge(entry.status)}
      <span class="hint">${esc(fmt(entry.createdAt))} 提交</span>`;
  }
  function render(editing = false) {
    const records = Leadership.mine();
    const pending = records.find(r => r.status === '待审核');
    const current = pending || records[0];
    const managed = db.clubs.filter(c => c.leaderId === user.id);
    const assigned = managed.find(c => c.id === current?.clubId) || managed[0];
    const clubs = db.clubs.filter(c => c.active);
    const canApply = !pending && !assigned;
    const previous = current && ['已驳回','已撤回'].includes(current.status);
    const showForm = canApply && (!previous || editing);
    const showRecord = current && (!assigned || pending ||
      (assigned.id === current.clubId && current.status === '已通过'));
    const older = records.filter(r => !showRecord || r !== current);
    const stage = pending ? 1 : assigned ? 2 : 0;
    steps.forEach((li,i) => {
      li.classList.toggle('done',i < stage);
      if (i === stage) li.setAttribute('aria-current','step');
      else li.removeAttribute('aria-current');
    });
    error.textContent = '';
    result.replaceChildren();
    title.textContent = assigned && !pending ? '我的任职信息' : '社团申请';
    if (assigned && !pending) {
      result.innerHTML = `<h2>我负责的社团</h2>
        <ul class="apply-owned">${managed.map(c => `<li>${esc(c.name)} ${badge(c.active ? '已启用' : '已停用')}</li>`).join('')}</ul>
        <div class="actions"><a class="btn primary" href="${App.pages}leader.jsp">进入社团工作台</a></div>`;
    } else if (current) {
      result.innerHTML = `<h2 class="apply-summary">${summary(current)}</h2>`;
    }
    if (showRecord) {
      if (assigned && !pending) {
        result.insertAdjacentHTML('beforeend',`<h2 class="apply-summary">${summary(current)}</h2>`);
      }
      result.insertAdjacentHTML('beforeend',feedback(current));
      if (!editing) result.insertAdjacentHTML('beforeend',contents(current));
    }
    if (pending) {
      result.insertAdjacentHTML('beforeend',`<p class="hint">管理员正在审核。若需修改，请先撤回申请。</p>
        <div class="actions"><button type="button" class="btn" data-refresh>刷新进度</button>
        <button type="button" class="link" data-withdraw
        data-endpoint="/leader-applications/withdraw">撤回申请</button></div>`);
      result.querySelector('[data-refresh]').addEventListener('click', () => location.reload());
      result.querySelector('[data-withdraw]').addEventListener('click',async () => {
        const confirmed = await App.confirm({title:'撤回申请？',
          message:'撤回后，管理员将无法继续审核这份申请。你可以修改后重新提交。', ok:'确认撤回', danger:true});
        if (confirmed) finish(await Leadership.withdraw(pending.id));
      });
    } else if (canApply && previous && !editing) {
      result.insertAdjacentHTML('beforeend','<div class="actions"><button class="btn primary" type="button" data-reapply>修改并重新申请</button></div>');
      result.querySelector('[data-reapply]').addEventListener('click',() => {
        render(true);
        (kind.value === 'create' ? clubName : clubId.disabled ? kind[0] : clubId).focus();
      });
    } else if (!assigned && current?.status === '已通过') {
      result.insertAdjacentHTML('beforeend','<p class="hint">上次申请已通过，当前任职已结束。你可以提交新的申请。</p>');
    }
    result.hidden = !result.childElementCount;
    form.hidden = !showForm;
    if (showForm) {
      cancel.hidden = !editing;
      form.querySelectorAll('.field-error').forEach(el => el.remove());
      form.querySelectorAll('[aria-invalid]').forEach(field => field.removeAttribute('aria-invalid'));
      clubId.replaceChildren(new Option('请选择社团',''));
      for (const c of clubs) clubId.add(new Option(c.name, String(c.id)));
      kind.value = editing ? current.kind : 'create';
      if (editing && kind.value === 'transfer' && clubs.some(c => c.id === current.clubId)) clubId.value = String(current.clubId);
      for (const field of [clubName, category, description, contact]) {
        field.value = editing && kind.value === 'create' ? current[field.name] || '' : '';
      }
      syncKind();
      reason.value = editing ? current.reason : '';
      plan.value = editing ? current.plan : '';
      count(reason);
      count(plan);
    }
    history.closest('section').hidden = !older.length;
    history.innerHTML = older.map(r => `<details>
      <summary>${summary(r)}</summary>${feedback(r)}${contents(r)}
    </details>`).join('');
  }

  function finish(response) {
    if (!response.ok) {
      if (response.message) error.textContent = response.message;
      return;
    }
    render();
    title.focus();
    notify(response.message);
  }
  cancel.addEventListener('click',() => { render(); title.focus(); });
  form.addEventListener('submit',async event => {
    event.preventDefault();
    if (form.hidden || submit.disabled) return;
    const fields = {kind:kind.value, reason:reason.value.trim(), plan:plan.value.trim()};
    if (kind.value === 'create') {
      if (!clubName.value.trim()) return fieldError(clubName,'请填写社团名称。');
      if (!category.value) return fieldError(category,'请选择社团类别。');
      if (!description.value.trim()) return fieldError(description,'请填写社团简介。');
      Object.assign(fields,{clubName:clubName.value.trim(), category:category.value,
        description:description.value.trim(), contact:contact.value.trim()});
    } else {
      if (!clubId.value) return fieldError(clubId,'请选择接任的社团。');
      fields.clubId = Number(clubId.value);
    }
    if (!reason.value.trim()) return fieldError(reason,'请填写申请理由。');
    if (!plan.value.trim()) return fieldError(plan,'请填写工作计划。');
    finish(await Leadership.apply(fields, form));
  });
  render();
})();
