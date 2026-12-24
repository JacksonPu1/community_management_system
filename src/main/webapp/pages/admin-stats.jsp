<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" isELIgnored="false" trimDirectiveWhitespaces="true" %>
<!doctype html>
<html lang="zh-CN" data-context-path="${pageContext.request.contextPath}">
<head>
  <%@ include file="/WEB-INF/jspf/head.jspf" %>
  <title>数据统计 · 集野</title>
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/desk.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/admin-review.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/terrain.css">
  <%@ include file="/WEB-INF/jspf/scripts.jspf" %>
  <script defer src="${pageContext.request.contextPath}/assets/js/desk.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/admin-stats.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/terrain.js"></script>
</head>
<body data-page="admin-stats" data-role="admin">
  <%@ include file="/WEB-INF/jspf/header.jspf" %>
  <main id="main" class="desk">
    <%@ include file="/WEB-INF/jspf/sidebar.jspf" %>
    <section class="desk-body" data-endpoint="/admin/stats" aria-labelledby="heading">
      <div class="desk-header">
        <h1 class="marker" id="heading">数据统计</h1>
        <select id="club-filter" name="clubId" aria-label="按社团筛选统计数据">
          <option value="">全部社团</option>
        </select>
      </div>
      <dl class="desk-total" aria-live="polite">
        <div><dt>活动总数</dt><dd id="total">—</dd></div>
        <div><dt>待审核</dt><dd id="pending">—</dd></div>
        <div><dt>有效报名</dt><dd id="registered">—</dd></div>
        <div><dt>签到人数</dt><dd id="present">—</dd></div>
        <div><dt>签到率</dt><dd id="rate">—</dd></div>
      </dl>
      <p class="desk-note">已签到计入有效报名。已取消活动不计入报名和签到汇总。无有效报名时，签到率显示为「—」。</p>
      <h2 class="stats-heading">活动明细</h2>
      <div id="event-stats"></div>
      <h2 class="stats-heading">各社团活动数</h2>
      <div id="club-stats"></div>
    </section>
  </main>
  <%@ include file="/WEB-INF/jspf/footer.jspf" %>
</body>
</html>
