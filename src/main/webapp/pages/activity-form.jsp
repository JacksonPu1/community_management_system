<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" isELIgnored="false" trimDirectiveWhitespaces="true" %>
<!doctype html>
<html lang="zh-CN" data-context-path="${pageContext.request.contextPath}">
<head>
  <%@ include file="/WEB-INF/jspf/head.jspf" %>
  <title>新建活动 · 集野</title>
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/desk.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/leader.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/terrain.css">
  <%@ include file="/WEB-INF/jspf/scripts.jspf" %>
  <script defer src="${pageContext.request.contextPath}/assets/js/desk.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/leader-form.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/terrain.js"></script>
</head>
<body data-page="activity-form" data-role="leader">
  <%@ include file="/WEB-INF/jspf/header.jspf" %>
  <main id="main" class="desk">
    <%@ include file="/WEB-INF/jspf/sidebar.jspf" %>
    <section class="desk-body" aria-labelledby="heading">
      <div class="desk-header">
        <h1 class="marker" id="heading">新建活动</h1>
        <a class="link leader-back" href="${pageContext.request.contextPath}/pages/leader.jsp">返回活动管理</a>
      </div>
      <%-- 新建和修改复用表单，修改时使用 POST /activity/update。 --%>
      <form class="desk-grid leader-form" id="activity-form" method="post" data-endpoint="/activity/create" novalidate>
        <input type="hidden" name="id" disabled>
        <p id="review-note" class="desk-note warn" hidden></p>
        <label class="field">活动名称
          <input type="text" name="title" maxlength="150" placeholder="输入活动名称" required>
        </label>
        <label class="field">类别
          <select name="category" required></select>
        </label>
        <label class="field">地点
          <input type="text" name="location" maxlength="200" placeholder="填写具体的集合地点" required>
        </label>
        <label class="field">人数上限
          <input type="number" name="capacity" min="1" max="2147483647" step="1" inputmode="numeric" required>
        </label>
        <label class="field">报名开始
          <input type="datetime-local" name="signupStart" required>
        </label>
        <label class="field">报名截止
          <input type="datetime-local" name="signupDeadline" required>
        </label>
        <label class="field">活动开始
          <input type="datetime-local" name="startTime" required>
        </label>
        <label class="field">活动结束
          <input type="datetime-local" name="endTime" required>
        </label>
        <label class="field desk-wide">活动简介
          <textarea name="description" rows="4" placeholder="说明活动内容、集合安排和参加须知" required></textarea>
        </label>
        <p id="form-error" class="desk-error" role="alert"></p>
        <div class="actions">
          <a class="btn" href="${pageContext.request.contextPath}/pages/leader.jsp">取消</a>
          <button class="btn primary" type="submit" id="save-activity">保存草稿</button>
        </div>
      </form>
    </section>
  </main>
  <%@ include file="/WEB-INF/jspf/footer.jspf" %>
</body>
</html>
