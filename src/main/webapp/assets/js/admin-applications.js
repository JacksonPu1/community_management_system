/* 管理员只能审核待审申请。任职变动由 Leadership.review 在保存时再次核验。 */
(() => {
  'use strict';
  if (!App.allowed || App.role !== 'admin') return;
  const {db, esc, fmt, status} = App;
  const counts = document.getElementById('application-counts');
  const filters = document.getElementById('application-filters');
  const list = document.getElementById('application-list');
  const search = document.getElementById('search');
  const states = ['待审核', '已通过', '已驳回', '已撤回'];
  const kindLabel = r => r.kind === 'create' ? '创建新社团' : '接任已有社团';
  let filter = '全部';
  filters.innerHTML = ['全部', ...states].map(s => `<button type="button">${s}</button>`).join('');

  function render() {
    const records = Leadership.all();
    counts.innerHTML = states.map(s =>
      `<div><dt>${s}</dt><dd>${records.filter(r => r.status === s).length}</dd></div>`
    ).join('');
    for (const button of filters.children) button.setAttribute('aria-pressed', String(button.textContent === filter));
    const query = search.value.trim().toLowerCase();
    const results = records.filter(r => (filter === '全部' || filter === r.status) &&
      [r.studentName, r.studentNo, r.clubName, kindLabel(r)].some(v => String(v).toLowerCase().includes(query)));
    const rows = results.map(r => [
      `${esc(r.studentName)}<span class="hint">${esc(r.studentNo)}</span>`,
      `${esc(r.clubName)}<span class="hint">${kindLabel(r)}</span>`, esc(fmt(r.createdAt)), status(r.status),
      `<button type="button" class="link" data-application="${esc(r.id)}" aria-haspopup="dialog">${r.status === '待审核' ? '审核' : '查看'}</button>`
    ]);
    const empty = !records.length ? '暂无社团申请。学生提交后，申请会显示在这里。' :
      query ? '没有找到匹配的申请，请尝试其他关键词。' :
      filter === '待审核' ? '待审核申请已全部处理。' : '暂无该状态的申请。';
    App.table(list, ['申请人', '申请社团', '提交时间', '状态', '操作'], rows, empty);
  }

  function approvalBlock(r, club, student) {
    if (!student?.active || student.role !== 'student') return '申请人已停用或身份已变更，无法通过申请。';
    if (db.clubs.some(c => c.leaderId === student.id)) return '申请人已担任社团负责人，无法重复分配。';
    if (r.kind === 'create') {
      return db.clubs.some(c => c.name.trim().toLowerCase() === r.clubName.trim().toLowerCase())
        ? '已存在同名社团，请驳回并提醒学生修改社团名称。' : '';
    }
    if (!club?.active) return '该社团已停用或不存在，无法通过申请。';
    if ((club.leaderId ?? null) !== r.priorLeaderId) return '提交后该社团已更换负责人，请驳回并提醒学生重新申请。';
    return '';
  }

  function openRecord(r) {
    const pending = r.status === '待审核';
    const create = r.kind === 'create';
    const club = db.clubs.find(c => c.id === r.clubId);
    const owner = db.users.find(u => u.id === club?.leaderId);
    const student = db.users.find(u => u.id === r.studentId);
    const pair = (key, value) => `<dt>${key}</dt><dd>${esc(value)}</dd>`;
    const facts = [
      `<dt>申请状态</dt><dd>${status(r.status)}</dd>`,
      pair('申请人', `${r.studentName}（${r.studentNo}）`),
      pair('申请类型', kindLabel(r)),
      pair(create ? '拟建社团' : '申请社团', r.clubName),
      club && club.name !== r.clubName ? pair('现社团名', club.name) : '',
      ...(create ? [pair('社团类别', r.category), pair('社团简介', r.description), pair('联系方式', r.contact || '未填写')] :
        [pair('现负责人', owner?.name || '未分配')]),
      pair('提交时间', fmt(r.createdAt)),
      pair('申请理由', r.reason),
      pair('工作计划', r.plan)
    ];
    if (r.reviewedAt) facts.push(pair('审核人', r.reviewerName), pair('审核时间', fmt(r.reviewedAt)), pair('审核意见', r.comment || '未填写'));
    if (r.withdrawnAt) facts.push(pair('撤回时间', fmt(r.withdrawnAt)));
    const block = pending && approvalBlock(r, club, student);
    const transfer = owner ? `原负责人${owner.name}将失去对该社团的管理权限。` : '';
    const effect = create ? `创建「${r.clubName}」，并由${r.studentName}担任负责人` :
      `将「${r.clubName}」的管理权限交给${r.studentName}`;
    const note = block || `通过后将${effect}。${transfer}申请人可直接用学生账号进入社团工作台。`;
    const dialog = App.modal(pending ? (create ? '审核建社申请' : '审核接任申请') : '社团申请详情',
      `<dl class="desk-kv application-facts">${facts.join('')}</dl>` +
      (pending ? `<p class="desk-note${block ? ' warn' : ''}">${esc(note)}</p>` +
        document.getElementById('application-review').innerHTML : ''), true);
    if (!pending) return;

    const form = dialog.querySelector('form');
    const comment = form.elements.comment;
    form.elements.applicationId.value = r.id;
    form.querySelector('[value="已通过"]').disabled = Boolean(block);
    const error = form.querySelector('[role="alert"]');
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const decision = event.submitter?.value;
      if (!['已通过','已驳回'].includes(decision)) return;
      const text = comment.value.trim();
      if (decision === '已通过') {
        if (block || !await App.confirm({
          title: create ? '确认创建社团？' : '确认更换社团负责人？',
          message: `确认${effect}（学号 ${r.studentNo}）？${transfer}`,
          ok: '确认通过', cancel: '返回核对'
        })) return;
      } else if (!text) {
        return App.fieldError(comment, '请填写驳回意见，说明需要补充或修改的内容。');
      }
      const result = await Leadership.review(r.id, decision, text);
      if (!result.ok) {
        error.textContent = result.message;
        return;
      }
      dialog.close();
      render();
      const next = list.querySelector(`[data-application="${r.id}"]`) ||
        list.querySelector('[data-application]') || filters.querySelector('[aria-pressed=true]');
      next.focus({preventScroll:true});
      App.notify(result.message);
    });
  }

  filters.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    filter = button.textContent;
    render();
  });
  search.addEventListener('input', render);
  list.addEventListener('click', event => {
    const button = event.target.closest('[data-application]');
    if (!button) return;
    const record = Leadership.all().find(r => r.id === Number(button.dataset.application));
    if (record) openRecord(record);
    else render();
  });
  render();
})();
