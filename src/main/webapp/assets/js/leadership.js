/* 负责人申请的本地联调适配层。接入后，申请人、审核人、任职关系和时间由服务端决定。 */
(() => {
  'use strict';
  const {db, user, role, allowed, now} = App;
  const records = db.leadershipApplications;
  const fail = message => ({ok:false, message});
  const text = value => typeof value === 'string' ? value.trim() : '';
  const can = kind => allowed && user?.active && role === kind && db.currentId === user.id;
  const assigned = id => db.clubs.some(c => c.leaderId === id);
  const pending = id => records.find(r => r.id === Number(id) && r.status === '待审核');
  const stale = () => JiyeDemo.changed();
  const refresh = () => fail('申请或社团资料已更新，请刷新页面后重试。');

  function commit(message) {
    if (!App.save()) return fail('未能保存，请刷新后核对申请状态。');
    document.dispatchEvent(new Event('leadership-updated'));
    return {ok:true, message};
  }

  function apply({clubId, reason, plan}) {
    if (!can('student')) return fail('请使用学生账号提交申请。');
    if (stale()) return refresh();
    if (assigned(user.id)) return fail('你已担任社团负责人。');
    if (records.some(r => r.studentId === user.id && r.status === '待审核')) {
      return fail('已有待审核申请。修改前请先撤回。');
    }
    const club = db.clubs.find(c => c.id === Number(clubId) && c.active);
    if (!club) return fail('请选择已启用的社团。');
    reason = text(reason);
    plan = text(plan);
    if (!reason || reason.length > 300) return fail('请填写 1 至 300 字的申请理由。');
    if (!plan || plan.length > 500) return fail('请填写 1 至 500 字的工作计划。');
    records.unshift({
      id: App.nextId(records), studentId:user.id, studentName:user.name, studentNo:user.no,
      clubId:club.id, clubName:club.name, priorLeaderId:club.leaderId ?? null,
      reason, plan, status:'待审核', createdAt:now, withdrawnAt:null,
      reviewerId:null, reviewerName:'', reviewedAt:null, comment:''
    });
    return commit('申请已提交，可在本页查看审核进度。');
  }

  function withdraw(id) {
    if (!can('student')) return fail('请使用申请人的学生账号撤回。');
    if (stale()) return refresh();
    const record = pending(id);
    if (!record || record.studentId !== user.id) return fail('只能撤回本人待审核的申请。');
    Object.assign(record,{status:'已撤回', withdrawnAt:now});
    return commit('已撤回申请。');
  }

  function review(id, decision, comment) {
    if (!can('admin')) return fail('仅管理员可审核负责人申请。');
    if (stale()) return refresh();
    const record = pending(id);
    if (!record) return fail('该申请已处理或已撤回。');
    if (!['已通过','已驳回'].includes(decision)) return fail('请选择审核结果。');
    comment = text(comment);
    if (!comment && decision === '已驳回') return fail('请填写驳回意见。');
    if (comment.length > 300) return fail('审核意见最多 300 字。');

    // 只在所有前置条件仍成立时移交。审批与社团变更写入同一份记录。
    if (decision === '已通过') {
      const club = db.clubs.find(c => c.id === record.clubId);
      const student = db.users.find(u => u.id === record.studentId);
      if (!club?.active) return fail('该社团当前不可用，无法通过申请。');
      if (!student?.active || student.role !== 'student') return fail('申请人已停用或身份已变化。');
      if (assigned(student.id)) return fail('申请人已有任职，无法重复分配。');
      if ((club.leaderId ?? null) !== record.priorLeaderId) {
        return fail('提交后社团负责人已变更。请驳回此申请，并请学生重新申请。');
      }
      club.leaderId = student.id;
    }
    Object.assign(record, {status:decision, comment, reviewerId:user.id, reviewerName:user.name, reviewedAt:now});
    return commit(decision === '已通过' ? '申请已通过，已更新社团负责人。' : '已驳回申请，学生可查看意见。');
  }

  window.Leadership = {
    mine: () => can('student') ? records.filter(r => r.studentId === user.id) : [],
    all: () => can('admin') ? records.slice() : [],
    apply, withdraw, review
  };
})();
