<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" isELIgnored="false" trimDirectiveWhitespaces="true" %>
<!doctype html>
<html lang="zh-CN" data-context-path="${pageContext.request.contextPath}">
<head>
  <%@ include file="/WEB-INF/jspf/head.jspf" %>
  <title>社团申请 · 集野</title>
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/public.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/leader-apply.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/terrain.css">
  <%@ include file="/WEB-INF/jspf/scripts.jspf" %>
  <script defer src="${pageContext.request.contextPath}/assets/js/leadership.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/leader-apply.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/terrain.js"></script>
</head>
<body data-page="leader-apply" data-role="student">
  <%@ include file="/WEB-INF/jspf/header.jspf" %>
  <main id="main" class="apply-page">
    <article class="paper apply-ticket" aria-labelledby="application-title">
      <div class="apply-body">
        <h1 id="application-title" class="marker" tabindex="-1">社团申请</h1>
        <p class="applicant"><span data-icon="user"></span><span id="applicant-name"></span></p>
        <section id="request-result" hidden aria-label="申请进度"></section>
        <form id="leader-request" method="post" data-endpoint="/leader-applications" hidden novalidate>
          <div class="apply-kind" role="radiogroup" aria-label="申请类型">
            <label><input type="radio" name="kind" value="create" checked>创建新社团</label>
            <label><input type="radio" name="kind" value="transfer">接任已有社团</label>
          </div>
          <p class="hint" id="kind-note"></p>
          <fieldset id="proposal" aria-label="拟建社团资料">
            <div class="proposal-row">
              <label class="field">社团名称
                <input name="clubName" maxlength="100" placeholder="如 山野摄影社" required>
              </label>
              <label class="field">社团类别
                <select name="category" required><option value="">请选择类别</option></select>
              </label>
            </div>
            <label class="field">社团简介
              <textarea name="description" maxlength="4000" rows="2" placeholder="社团面向哪些同学？平时会组织什么活动？" required></textarea>
            </label>
            <label class="field">联系方式（选填）
              <input name="contact" maxlength="100" placeholder="社团邮箱或固定活动地点">
            </label>
          </fieldset>
          <div class="field" hidden>
            <label for="club-id">选择已有社团</label>
            <select id="club-id" name="clubId" required></select>
          </div>
          <div class="field">
            <div class="apply-label">
              <label for="reason">申请理由</label>
              <span id="reason-count"></span>
            </div>
            <textarea id="reason" name="reason" rows="3" maxlength="300" required
              aria-describedby="reason-count" placeholder="说说你的想法和组织活动的经历"></textarea>
          </div>
          <div class="field">
            <div class="apply-label">
              <label for="plan">工作计划</label>
              <span id="plan-count"></span>
            </div>
            <textarea id="plan" name="plan" rows="4" maxlength="500" required
              aria-describedby="plan-count" placeholder="打算如何招募成员、安排第一次活动？"></textarea>
          </div>
          <div class="actions">
            <button type="button" class="link" id="cancel-edit" hidden>取消修改</button>
            <button class="btn primary" type="submit">提交申请 <span data-icon="right"></span></button>
          </div>
        </form>
        <p role="alert" id="apply-error" class="field-error"></p>
      </div>
      <aside class="detail-stub apply-stub" aria-labelledby="steps-heading">
        <img class="apply-art" src="${pageContext.request.contextPath}/assets/images/outdoors.webp" alt="">
        <div class="apply-guide">
          <h2 id="steps-heading">申请流程</h2>
          <ol>
            <li>提交申请<p>每次申请一个社团，审核前可撤回修改。</p></li>
            <li>管理员审核<p>在本页查看进度及审核意见。</p></li>
            <li>进入社团工作台<p>通过后即可在本页进入工作台、发起活动。学生身份和报名记录会保留。</p></li>
          </ol>
        </div>
      </aside>
    </article>
    <section class="apply-history paper" aria-labelledby="history-title" hidden>
      <h2 id="history-title">过往申请</h2>
      <div id="request-history"></div>
    </section>
  </main>
  <%@ include file="/WEB-INF/jspf/footer.jspf" %>
</body>
</html>
