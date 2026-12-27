/* 页面展示报名状态，服务端在事务中检查时段、重复报名及容量。 */
(() => {
  'use strict';
  const { db, role, now, count, fmt } = App;
  const record = e => role === 'student' ? e.mine : null;
  const within = e => now >= e.open && now < e.deadline;

  function state(e, personal = true) {
    const me = personal && record(e);
    function show(label, tone = '', action = '', note = '') {
      return {label, tone, action, note};
    }
    if (e.status === '已取消') return show('活动已取消');
    if (e.status !== '已发布') return show('未发布');
    if (me && me.state === '已签到') return show('已签到', 'blue', '', '签到时间 ' + fmt(me.time));
    if (now >= e.end) return show(me && me.state === '已报名' ? '未到场' : '已结束');
    // 已报名者即使在满员状态也可以按时取消。
    if (me && me.state === '已报名') {
      return within(e) ? show('已报名', 'blue', '取消报名', '报名截止前可取消。') :
        show('已报名', 'blue', '', '报名已截止，无法取消。');
    }
    if (!db.clubs.find(c => c.id === e.clubId)?.active) return show('暂停报名', '', '', '社团已停用，暂停接受新报名。');
    if (now < e.open) return show('尚未开放', 'warm', '', fmt(e.open) + ' 开放报名');
    if (now >= e.start) return show('进行中', 'blue', '', '本场活动已开始，报名已截止。');
    if (now >= e.deadline) return show('报名已截止', '', '', '已超过报名截止时间。');
    if (count(e) >= e.cap) return show('已满员', '', '', '名额已满，可稍后再看。');
    return show('报名中', 'open', me ? '重新报名' : '立即报名', '活动开始后，请找社团负责人签到。');
  }

  function paint(node, s) {
    node.className = 'status ' + s.tone;
    node.textContent = s.label;
  }

  async function cancel(e, afterSave) {
    if (state(e).action !== '取消报名') return;
    const ok = await App.confirm({
      title: '取消「' + e.title + '」的报名？', message: '取消后将释放名额，重新报名时可能已满员。',
      cancel: '保留报名', ok: '确认取消报名', danger: true
    });
    if (!ok) return;
    const data = await App.post('/registration/cancel',{activityId:e.id});
    if (!data) return;
    e.registered = data.registered;
    e.mine.state = data.state;
    afterSave();
    App.notify('已取消报名，名额已释放');
  }

  async function register(e) {
    if (role !== 'student' || !['立即报名','重新报名'].includes(state(e).action)) return false;
    const data = await App.post('/registration/apply',{activityId:e.id});
    if (!data) {
      const latest = await App.read('/activity?id=' + e.id);
      if (latest?.events[0]) {
        e.mine = null;
        Object.assign(e,latest.events[0]);
        db.clubs = latest.clubs;
      }
      return false;
    }
    e.registered = data.registered;
    e.mine = {id:data.registrationId,state:data.state,time:null,registeredAt:data.now};
    return true;
  }

  window.Registration = {record, state, paint, cancel, register};
})();
