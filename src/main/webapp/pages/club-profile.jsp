<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" isELIgnored="false" trimDirectiveWhitespaces="true" %>
<!doctype html>
<html lang="zh-CN" data-context-path="${pageContext.request.contextPath}">
<head>
  <%@ include file="/WEB-INF/jspf/head.jspf" %>
  <title>社团资料 · 集野</title>
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/desk.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/leader.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/terrain.css">
  <%@ include file="/WEB-INF/jspf/scripts.jspf" %>
  <script defer src="${pageContext.request.contextPath}/assets/js/desk.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/leader-form.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/terrain.js"></script>
</head>
<body data-page="club-profile" data-role="leader">
  <%@ include file="/WEB-INF/jspf/header.jspf" %>
  <main id="main" class="desk">
    <%@ include file="/WEB-INF/jspf/sidebar.jspf" %>
    <section class="desk-body" aria-labelledby="heading">
      <div class="desk-header">
        <h1 class="marker" id="heading">社团资料</h1>
      </div>
      <div class="roster-heading">
        <h2 id="club-name"></h2>
        <span id="club-status"></span>
      </div>
      <p class="hint leader-profile-meta" id="club-info"></p>
      <%-- GET /club/profile 返回当前资料，POST 同一路径仅修改简介与联系方式。 --%>
      <form id="profile-form" class="desk-grid desk-profile" data-endpoint="/club/profile" method="post" novalidate>
        <label class="field desk-wide">社团简介
          <textarea name="description" rows="6" placeholder="介绍社团特色和日常活动" required></textarea>
        </label>
        <label class="field desk-wide">联系方式
          <input type="text" name="contact" maxlength="100" placeholder="填写社团的公开联系方式" required>
        </label>
        <div class="actions">
          <button class="btn" type="reset">还原修改</button>
          <button class="btn primary" type="submit">保存资料</button>
        </div>
      </form>
    </section>
  </main>
  <%@ include file="/WEB-INF/jspf/footer.jspf" %>
</body>
</html>
