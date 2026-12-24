<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" isELIgnored="false" trimDirectiveWhitespaces="true" %>
<!doctype html>
<html lang="zh-CN" data-context-path="${pageContext.request.contextPath}">
<head>
  <%@ include file="/WEB-INF/jspf/head.jspf" %>
  <title>活动详情 · 集野</title>
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/desk.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/leader.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/terrain.css">
  <%@ include file="/WEB-INF/jspf/scripts.jspf" %>
  <script defer src="${pageContext.request.contextPath}/assets/js/desk.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/leader.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/terrain.js"></script>
</head>
<body data-page="club-activity" data-role="leader">
  <%@ include file="/WEB-INF/jspf/header.jspf" %>
  <main id="main" class="desk">
    <%@ include file="/WEB-INF/jspf/sidebar.jspf" %>
    <section class="desk-body" aria-labelledby="heading">
      <div class="desk-header">
        <h1 class="marker" id="heading">活动详情</h1>
        <a class="link leader-back" href="${pageContext.request.contextPath}/pages/leader.jsp">返回活动管理</a>
      </div>
      <%-- GET /club/activity?id=… 供负责人查看草稿、活动资料及每次审核记录。 --%>
      <div class="leader-detail" data-endpoint="/club/activity">
        <div id="activity-stage"></div>
        <div id="activity-facts"></div>
        <div class="leader-history" id="review-history"></div>
        <div class="desk-controls" id="detail-actions"></div>
      </div>
    </section>
  </main>
  <%@ include file="/WEB-INF/jspf/footer.jspf" %>
</body>
</html>
