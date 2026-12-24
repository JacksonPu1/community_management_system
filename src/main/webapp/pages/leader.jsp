<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" isELIgnored="false" trimDirectiveWhitespaces="true" %>
<!doctype html>
<html lang="zh-CN" data-context-path="${pageContext.request.contextPath}">
<head>
  <%@ include file="/WEB-INF/jspf/head.jspf" %>
  <title>活动管理 · 集野</title>
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/desk.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/leader.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/terrain.css">
  <%@ include file="/WEB-INF/jspf/scripts.jspf" %>
  <script defer src="${pageContext.request.contextPath}/assets/js/desk.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/leader.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/terrain.js"></script>
</head>
<body data-page="leader" data-role="leader">
  <%@ include file="/WEB-INF/jspf/header.jspf" %>
  <main id="main" class="desk">
    <%@ include file="/WEB-INF/jspf/sidebar.jspf" %>
    <section class="desk-body" aria-labelledby="heading">
      <div class="desk-header">
        <h1 class="marker" id="heading">活动管理</h1>
        <a class="btn primary" id="new-activity" href="${pageContext.request.contextPath}/pages/activity-form.jsp">新建活动</a>
      </div>
      <dl class="desk-total overview" id="overview" aria-label="本社团全部活动概览"></dl>
      <div class="desk-tabs" id="filters" role="group" aria-label="按审核状态筛选"></div>
      <p class="desk-note warn" id="club-notice" hidden>社团已停用，暂停新建、提交、发布和接收新报名。已有名单仍可签到。</p>
      <%-- GET /club/activities。列表只显示当前负责人所选社团的活动。 --%>
      <div id="activity-list" data-endpoint="/club/activities" aria-live="polite"></div>
    </section>
  </main>
  <%@ include file="/WEB-INF/jspf/footer.jspf" %>
</body>
</html>
