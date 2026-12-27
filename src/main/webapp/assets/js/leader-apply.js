/* 学生端仅展示当前账号的任职申请。提交与审批规则由 leadership.js 共享。 */
(() => {
  'use strict';
  if (!App.allowed) return;
  const { user, db, esc, fmt, notify, fieldError } = App;
  const form = document.getElementById('leader-request');
  const {clubId, reason, plan} = form.elements;
  const result = document.getElementById('request-result');
  const error = document.getElementById('apply-error');
  const cancel = document.getElementById('cancel-edit');
  const title = document.getElementById('application-title');
  const steps = document.querySelectorAll('.apply-guide li');
  const history = document.getElementById('request-history');
  document.getElementById('applicant-name').textContent = user.name + '　' + user.no;

  function count(field) {
    document.getElementById(field.id + '-count').textContent = field.value.length + ' / ' + field.maxLength;
  }
  for (const field of [reason, plan]) field.addEventListener('input', () => count(field));

  function badge(state) {
    const tone = {'待审核':'warm', '已通过':'open', '已驳回':'declined'}[state] || '';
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
    return `<dl class="apply-copy">
      <dt>申请理由</dt><dd>${esc(entry.reason)}</dd>
      <dt>工作计划</dt><dd>${esc(entry.plan)}</dd></dl>`;
  }
  function summary(entry) {
    return `<span>${esc(entry.clubName)}</span> ${badge(entry.status)}
      <span class="hint">${esc(fmt(entry.createdAt))} 提交</span>`;
  }
  function render(editing = false) {
    const records = Leadership.mine();
    const pending = records.find(r => r.status === '待审核');
    const current = pending || records[0];
    const assigned = db.clubs.find(c => c.leaderId === user.id);
    const clubs = db.clubs.filter(c => c.active);
    const canApply = !pending && !assigned && clubs.length > 0;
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
    title.textContent = assigned && !pending ? '我的任职信息' : '申请成为社团负责人';
    if (assigned && !pending) {
      result.innerHTML = `<h2>${esc(assigned.name)}　${badge('已通过')}</h2>
        <p>你已是该社团的负责人。请退出登录，再用原账号选择「负责人」登录，进入社团工作台。</p>`;
    } else if (current) {
      result.innerHTML = `<h2 class="apply-summary">${summary(current)}</h2>`;
    }
    if (showRecord) {
      result.insertAdjacentHTML('beforeend',feedback(current));
      if (!editing) result.insertAdjacentHTML('beforeend',contents(current));
    }
    if (pending) {
      result.insertAdjacentHTML('beforeend',`<p class="hint">管理员正在审核。若需修改，请先撤回申请。</p>
        <div class="actions"><button type="button" class="btn" data-withdraw
        data-endpoint="/leader-applications/withdraw">撤回申请</button></div>`);
      result.querySelector('[data-withdraw]').addEventListener('click',async () => {
        const confirmed = await App.confirm({title:'撤回申请？',
          message:'撤回后，管理员将无法继续审核这份申请。你可以修改后重新提交。', ok:'确认撤回', danger:true});
        if (confirmed) finish(await Leadership.withdraw(pending.id));
      });
    } else if (!assigned && !clubs.length) {
      result.insertAdjacentHTML('beforeend','<p>暂无可申请的社团，请稍后再试。</p>');
    } else if (canApply && previous && !editing) {
      result.insertAdjacentHTML('beforeend','<div class="actions"><button class="btn primary" type="button" data-reapply>修改并重新申请</button></div>');
      result.querySelector('[data-reapply]').addEventListener('click',() => {
        render(true);
        clubId.focus();
      });
    } else if (!assigned && current?.status === '已通过') {
      result.insertAdjacentHTML('beforeend','<p class="hint">上次申请已通过，当前任职已结束。你可以提交新的申请。</p>');
    }
    result.hidden = !result.childElementCount;
    form.hidden = !showForm;
    if (showForm) {
      cancel.hidden = !editing;
      form.querySelectorAll('.field-error').forEach(el => el.remove());
      [clubId, reason, plan].forEach(field => field.removeAttribute('aria-invalid'));
      clubId.replaceChildren(new Option('请选择社团',''));
      for (const c of clubs) clubId.add(new Option(c.name, String(c.id)));
      if (editing && clubs.some(c => c.id === current.clubId)) clubId.value = String(current.clubId);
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
    if (form.hidden) return;
    if (!clubId.value) return fieldError(clubId,'请选择申请社团。');
    if (!reason.value.trim()) return fieldError(reason,'请填写申请理由。');
    if (!plan.value.trim()) return fieldError(plan,'请填写工作计划。');
    finish(await Leadership.apply({clubId:Number(clubId.value), reason:reason.value.trim(), plan:plan.value.trim()}));
  });
  render();
})();
