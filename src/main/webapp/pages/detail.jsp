<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" isELIgnored="false" trimDirectiveWhitespaces="true" %>
<!doctype html>
<html lang="zh-CN" data-context-path="${pageContext.request.contextPath}">
<head>
  <%@ include file="/WEB-INF/jspf/head.jspf" %>
  <title>活动详情 · 集野</title>
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/public.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/terrain.css">
  <%@ include file="/WEB-INF/jspf/scripts.jspf" %>
  <script defer src="${pageContext.request.contextPath}/assets/js/registration.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/detail.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/terrain.js"></script>
</head>
<body data-page="detail">
  <%@ include file="/WEB-INF/jspf/header.jspf" %>
  <main id="main" class="detailPage" data-endpoint="/activity">
    <a class="backlink" href="${pageContext.request.contextPath}/index.jsp" id="back"><span data-icon="left"></span>返回活动广场</a>
    <article id="event-detail" class="paper reveal">
      <img class="detailArt" id="artwork" alt="">
      <div class="detail-body">
        <div class="detail-title"><h1 id="title"></h1><span id="status" class="status"></span></div>
        <p id="sponsor"></p>
        <dl class="facts">
          <div><dt><span data-icon="clock"></span>活动时间</dt><dd id="when"></dd></div>
          <div><dt><span data-icon="pin"></span>活动地点</dt><dd id="where"></dd></div>
        </dl>
        <p id="description"></p>
      </div>
      <section class="detail-stub" aria-label="报名信息">
        <dl>
          <div class="seats">
            <dt>剩余名额</dt><dd id="remaining" aria-live="polite"></dd>
            <dd class="availability" aria-hidden="true"><span id="meter"></span></dd>
          </div>
          <div class="cutoff"><dt>报名截止</dt><dd id="deadline"></dd></div>
        </dl>
        <p class="hint" id="reason"></p>
        <div id="signup" aria-live="polite"></div>
      </section>
    </article>
  </main>
  <%@ include file="/WEB-INF/jspf/footer.jspf" %>
</body>
</html>
