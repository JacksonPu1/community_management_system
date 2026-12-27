(() => {
  'use strict';

  if (!App.allowed || App.role !== 'leader' || !App.club) return;
  const { club, db, params, fieldError } = App;

  function profilePage() {
    const form = document.getElementById('profile-form');
    const fields = form.elements;
    document.getElementById('club-name').textContent = club.name;
    document.getElementById('club-status').innerHTML = App.status(club.active ? '启用中' : '已停用');
    document.getElementById('club-info').textContent = [club.cat, '负责人 ' + App.user.name]
      .filter(Boolean).join('　·　');

    function setDefaults() {
      fields.description.defaultValue = club.desc;
      fields.contact.defaultValue = club.contact;
    }

    setDefaults();
    form.addEventListener('reset', () => {
      for (const field of [fields.description, fields.contact]) {
        field.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const desc = fields.description.value.trim();
      const contact = fields.contact.value.trim();
      if (!desc) return fieldError(fields.description, '请填写社团简介。');
      if (!contact) return fieldError(fields.contact, '请填写联系方式。');
      const saved = await App.post('/club/profile', {clubId:club.id,version:club.version,description:desc,contact}, form);
      if (!saved) return;
      club.version = saved.version;
      club.desc = desc;
      club.contact = contact;
      setDefaults();
      form.reset();
      App.notify('社团资料已更新。');
    });
  }

  // 页面沿用原活动字段，提交时按接口字段名转换。
  function fillActivity(form, activity) {
    const fields = form.elements;
    for (const category of App.categories) {
      fields.category.add(new Option(category, category));
    }
    fields.title.value = activity.title;
    fields.category.value = activity.cat;
    fields.location.value = activity.place;
    fields.capacity.value = activity.cap;
    fields.signupStart.value = activity.open;
    fields.signupDeadline.value = activity.deadline;
    fields.startTime.value = activity.start;
    fields.endTime.value = activity.end;
    fields.description.value = activity.desc;
  }

  function readActivity(form) {
    const fields = form.elements;
    const data = Object.fromEntries(new FormData(form));
    const required = {
      title: '活动名称', category: '类别', location: '地点', capacity: '人数上限',
      signupStart: '报名开始时间', signupDeadline: '报名截止时间',
      startTime: '活动开始时间', endTime: '活动结束时间', description: '活动简介'
    };
    for (const [name, label] of Object.entries(required)) {
      if (!data[name].trim()) {
        fieldError(fields[name], `请填写${label}。`);
        return null;
      }
    }

    const cap = Number(data.capacity);
    if (!Number.isInteger(cap) || !fields.capacity.validity.valid) {
      fieldError(fields.capacity, '人数上限须为 1 到 2147483647 之间的整数。');
      return null;
    }

    // 按业务时区输入分钟精度的本地时间，可直接比较标准 datetime-local 字符串。
    for (const name of ['signupStart', 'signupDeadline', 'startTime', 'endTime']) {
      if (!fields[name].validity.valid || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(data[name])) {
        fieldError(fields[name], '请选择有效日期，时间精确到分钟。');
        return null;
      }
    }
    if (data.signupStart >= data.signupDeadline) {
      fieldError(fields.signupDeadline, '报名截止时间须晚于报名开始时间。');
      return null;
    }
    if (data.signupDeadline > data.startTime) {
      fieldError(fields.signupDeadline, '报名截止时间不能晚于活动开始时间。');
      return null;
    }
    if (data.startTime >= data.endTime) {
      fieldError(fields.endTime, '活动结束时间须晚于活动开始时间。');
      return null;
    }
    return {
      title: data.title.trim(), cat: data.category, place: data.location.trim(), cap,
      open: data.signupStart, deadline: data.signupDeadline,
      start: data.startTime, end: data.endTime, desc: data.description.trim()
    };
  }

  function activityPage() {
    const form = document.getElementById('activity-form');
    const error = document.getElementById('form-error');
    const edit = params.has('id');
    const activity = db.events.find(e => e.id === Number(params.get('id')) && e.clubId === club.id);

    if (!edit && !club.active) return App.missing('社团已停用，暂时无法新建活动', App.pages + 'leader.jsp');
    if (edit && !activity) return App.missing('没有找到该社团的活动', App.pages + 'leader.jsp');
    if (edit && !['草稿', '已驳回'].includes(activity.status)) {
      return App.missing('仅可修改草稿或已驳回的活动', App.pages + 'leader.jsp');
    }

    if (edit) {
      form.dataset.endpoint = '/activity/update';
      form.elements.id.disabled = false;
      form.elements.id.value = activity.id;
      document.title = '修改活动 · 集野';
      document.getElementById('heading').textContent = '修改活动';
      document.getElementById('save-activity').textContent = '保存修改';
      if (activity.status === '已驳回') {
        const notice = document.getElementById('review-note');
        notice.hidden = false;
        notice.textContent = '驳回意见　' + activity.comment;
      }
    }

    // 日期从服务器的业务时间顺推，避免浏览器本地时区改变默认值。
    const later = hours => new Date(Date.parse(App.now + 'Z') + hours * 3600000).toISOString().slice(0,16);
    fillActivity(form, activity || {
      title: '', cat: '学术', place: '', cap: 20, open: App.now, deadline: later(47),
      start: later(48), end: later(50), desc: ''
    });

    form.addEventListener('input', () => { error.textContent = ''; });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const values = readActivity(form);
      if (!values) return;

      if (edit && activity.status === '已驳回' && !activity.edited &&
          Object.entries(values).every(([key,value]) => activity[key] === value)) {
        error.textContent = '请根据驳回意见修改活动内容后再保存。';
        return;
      }
      const body = Object.fromEntries(new FormData(form));
      body.clubId = club.id;
      if (edit) Object.assign(body,{id:activity.id,version:activity.version});
      if (!await App.post(edit ? '/activity/update' : '/activity/create', body, form)) return;
      document.getElementById('save-activity').disabled = true;
      App.goto(App.pages + 'leader.jsp', edit ? '修改已保存。' : '草稿已保存，可在列表中提交审核。');
    });
  }

  if (document.body.dataset.page === 'club-profile') profilePage();
  else activityPage();
})();
