<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" isELIgnored="false" trimDirectiveWhitespaces="true" %>
<!doctype html>
<html lang="zh-CN" data-context-path="${pageContext.request.contextPath}">
<head>
  <%@ include file="/WEB-INF/jspf/head.jspf" %>
  <title>审核活动 · 集野</title>
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/desk.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/admin-review.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/terrain.css">
  <%@ include file="/WEB-INF/jspf/scripts.jspf" %>
  <script defer src="${pageContext.request.contextPath}/assets/js/desk.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/admin-review.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/terrain.js"></script>
</head>
<body data-page="review" data-role="admin">
  <%@ include file="/WEB-INF/jspf/header.jspf" %>
  <main id="main" class="desk">
    <%@ include file="/WEB-INF/jspf/sidebar.jspf" %>
    <section class="desk-body" aria-labelledby="heading">
      <div class="desk-header">
        <h1 class="marker" id="heading">审核活动</h1>
        <a class="link" id="back" href="${pageContext.request.contextPath}/pages/admin.jsp"><span data-icon="left"></span>返回列表</a>
      </div>
      <div class="desk-review review-layout">
        <section aria-label="申请信息">
          <div id="facts"></div>
          <p class="review-stage" id="stage"></p>
        </section>
        <%-- JSP 接入时服务端复核权限、提交版本和社团状态，同一事务写入审核结果与记录。 --%>
        <form method="post" id="review" data-endpoint="/admin/review" hidden>
          <input type="hidden" name="activityId">
          <input type="hidden" name="revision">
          <label class="field">审核意见
            <textarea name="comment" rows="5" maxlength="500" placeholder="驳回时请说明需要修改的内容"></textarea>
          </label>
          <p class="desk-note warn" id="inactive" hidden>该社团已停用，暂时无法通过审核。</p>
          <div class="actions">
            <button type="submit" name="result" value="REJECTED" class="btn danger">驳回</button>
            <button type="submit" name="result" value="APPROVED" class="btn primary">通过并发布</button>
          </div>
        </form>
        <div id="history"></div>
      </div>
    </section>
  </main>
  <%@ include file="/WEB-INF/jspf/footer.jspf" %>
</body>
</html>
