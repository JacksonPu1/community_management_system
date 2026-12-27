/* 审批和任职变更在同一数据库事务完成，成功后只刷新当前身份可见的申请。 */
(() => {
  'use strict';
  const {db,role} = App;
  async function change(path, fields, message, form = null) {
    const result = await App.post(path,fields,form);
    if (!result) return {ok:false,message:''};
    const next = await App.read(role === 'student' ? '/leader-applications/mine' : '/admin/leader-applications');
    if (!next) {
      location.reload();
      return {ok:false,message:'操作已提交，正在刷新。'};
    }
    Object.assign(db,next);
    document.dispatchEvent(new Event('leadership-updated'));
    return {ok:true,message};
  }
  window.Leadership = {
    mine: () => role === 'student' ? db.leadershipApplications : [],
    all: () => role === 'admin' ? db.leadershipApplications : [],
    apply: (fields, form) => change('/leader-applications',fields,'申请已提交，可在本页查看审核进度。',form),
    withdraw: applicationId => change('/leader-applications/withdraw',{applicationId},'已撤回申请。'),
    review: (applicationId,decision,comment) => change('/admin/leader-applications/review',
       {applicationId,decision:decision === '已通过'?'APPROVED':'REJECTED',comment},
       decision === '已通过'?'申请已通过，已更新社团负责人。':'申请已驳回。')
  };
})();
