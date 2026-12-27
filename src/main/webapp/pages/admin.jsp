<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" isELIgnored="false" trimDirectiveWhitespaces="true" %>
<!doctype html>
<html lang="zh-CN" data-context-path="${pageContext.request.contextPath}">
<head>
  <%@ include file="/WEB-INF/jspf/head.jspf" %>
  <title>待审核 · 集野</title>
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/desk.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/admin-review.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/terrain.css">
  <%@ include file="/WEB-INF/jspf/scripts.jspf" %>
  <script defer src="${pageContext.request.contextPath}/assets/js/desk.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/admin-review.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/terrain.js"></script>
</head>
<body data-page="admin" data-role="admin">
  <%@ include file="/WEB-INF/jspf/header.jspf" %>
  <main id="main" class="desk">
    <%@ include file="/WEB-INF/jspf/sidebar.jspf" %>
    <section class="desk-body" aria-labelledby="heading">
      <div class="desk-header">
        <h1 class="marker" id="heading">待审核</h1>
        <label class="admin-search">
          <span data-icon="search" aria-hidden="true"></span>
          <input type="search" id="search" name="q" placeholder="搜索活动或社团" aria-label="搜索活动或社团">
        </label>
      </div>
      <p class="desk-note" id="initial-password-notice" hidden>
        当前管理员仍在使用初始密码。请在开放网站前<button type="button" class="link" id="update-initial">修改密码</button>。
      </p>
      <dl class="desk-total overview" id="overview" aria-label="全校全部活动概览"></dl>
      <%-- GET /admin/activities?status=PENDING --%>
      <div id="activity-list" data-endpoint="/admin/activities" aria-live="polite"></div>
      <a id="all-link" class="link" href="${pageContext.request.contextPath}/pages/admin-activities.jsp" hidden>查看全部活动 <span data-icon="right"></span></a>
    </section>
  </main>
  <%@ include file="/WEB-INF/jspf/footer.jspf" %>
</body>
</html>
