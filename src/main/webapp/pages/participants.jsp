<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" isELIgnored="false" trimDirectiveWhitespaces="true" %>
<!doctype html>
<html lang="zh-CN" data-context-path="${pageContext.request.contextPath}">
<head>
  <%@ include file="/WEB-INF/jspf/head.jspf" %>
  <title>报名名单 · 集野</title>
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/desk.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/leader.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/terrain.css">
  <%@ include file="/WEB-INF/jspf/scripts.jspf" %>
  <script defer src="${pageContext.request.contextPath}/assets/js/desk.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/leader-roster.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/terrain.js"></script>
</head>
<body data-page="participants" data-role="leader">
  <%@ include file="/WEB-INF/jspf/header.jspf" %>
  <main id="main" class="desk">
    <%@ include file="/WEB-INF/jspf/sidebar.jspf" %>
    <section class="desk-body" aria-labelledby="heading">
      <div class="desk-header">
        <h1 class="marker" id="heading">报名名单</h1>
        <a class="link leader-back" href="${pageContext.request.contextPath}/pages/leader.jsp">返回活动管理</a>
      </div>
      <div class="roster-heading">
        <h2 id="activity-name"></h2>
        <span id="activity-stage"></span>
      </div>
      <p class="desk-note" id="roster-summary" role="status"></p>
      <div class="roster-bar" role="search">
        <label class="roster-search">
          <input type="search" id="search-people" placeholder="搜索姓名或学号" aria-label="搜索姓名或学号">
        </label>
        <label class="roster-filter">状态
          <select id="filter-people" aria-label="按报名状态筛选">
            <option value="">全部状态</option>
            <option>已报名</option>
            <option>已签到</option>
            <option>已取消报名</option>
            <option>未到场</option>
          </select>
        </label>
      </div>
      <%-- GET /club/participants。接入后使用报名记录标识提交 POST /club/checkin。 --%>
      <div id="participant-list" data-endpoint="/club/participants"></div>
    </section>
  </main>
  <%@ include file="/WEB-INF/jspf/footer.jspf" %>
</body>
</html>
