<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" isELIgnored="false" trimDirectiveWhitespaces="true" %>
<!doctype html>
<html lang="zh-CN" data-context-path="${pageContext.request.contextPath}">
<head>
  <%@ include file="/WEB-INF/jspf/head.jspf" %>
  <title>发现活动 · 集野</title>
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/home.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/terrain.css">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/assets/css/observing.css">
  <%@ include file="/WEB-INF/jspf/scripts.jspf" %>
  <script defer src="${pageContext.request.contextPath}/assets/js/registration.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/home.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/terrain.js"></script>
  <script defer src="${pageContext.request.contextPath}/assets/js/observing.js"></script>
</head>
<body data-page="index">
  <%@ include file="/WEB-INF/jspf/header.jspf" %>
  <main id="main">
    <div class="campus-window">
      <button data-campus-view type="button" aria-haspopup="dialog" aria-label="查看东北大学秦皇岛分校沉思广场全景">
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 10c0 5.6-8 12-8 12S4 15.6 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.7"/></svg>
        <span>沉思广场</span>
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/></svg>
      </button>
    </div>
    <%-- 只在有有效推荐时显示票面，避免首屏出现静态样例。 --%>
    <section hidden class="ticket" id="ticket" aria-label="推荐活动" aria-roledescription="轮播">
      <div class="art">
        <div class="sky" aria-hidden="true">
          <img id="poster" fetchpriority="high" draggable="false" alt="">
          <span class="stars"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>
        </div>
        <canvas id="scene" aria-hidden="true" hidden></canvas>
        <button id="dim-switch" type="button" aria-label="三维场景" aria-pressed="true" hidden>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"><path d="M12 2 21 7v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10"/></svg>
          <span>3D</span><i></i><span>版画</span>
        </button>
        <div class="slides" role="group" aria-label="跳到推荐活动"></div>
      </div>
      <div class="stub">
        <i class="tear" aria-hidden="true"></i>
        <img src="${pageContext.request.contextPath}/assets/images/stamp.svg" class="seal" alt="">
        <div class="ticket-copy" aria-live="polite" aria-atomic="true">
          <h1 id="headline"></h1>
          <div class="club" id="organizer"></div>
          <div class="meta"><span data-icon="clock"></span><time id="time"></time></div>
          <div class="meta"><span data-icon="pin"></span><span id="place"></span></div>
        </div>
        <div class="ticketFoot">
          <a class="btn primary" id="feature-link">查看详情 <span data-icon="right"></span></a>
          <div class="switches">
            <button type="button" class="circle" aria-label="上一个活动" data-step="-1" data-icon="left"></button>
            <button type="button" class="circle" aria-label="下一个活动" data-step="1" data-icon="right"></button>
          </div>
        </div>
      </div>
    </section>
    <section class="plaza" aria-labelledby="plaza-title">
      <form id="find" method="get" data-endpoint="/activities">
        <div class="listhead">
          <h2 id="plaza-title" class="marker">活动广场</h2>
          <label class="search">
            <span data-icon="search"></span>
            <input name="keyword" type="search" aria-label="搜索活动或社团" placeholder="搜索活动或社团" maxlength="150">
          </label>
          <button id="more-filters" type="button" aria-expanded="false" aria-controls="advanced">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
              <path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>
            </svg>筛选<span hidden></span>
          </button>
          <div class="views" role="group" aria-label="切换活动布局">
            <button type="button" aria-pressed="true" aria-label="卡片视图" title="卡片视图" data-view="grid" data-icon="grid"></button>
            <button type="button" aria-pressed="false" aria-label="列表视图" title="列表视图" data-view="list" data-icon="list"></button>
          </div>
        </div>
        <div id="advanced" hidden>
          <label>活动日期 <input type="date" name="date"></label>
          <label><input type="checkbox" name="available" value="1"> 只看可报名</label>
          <button type="button" class="link" id="clear-all">重置筛选</button>
        </div>
        <div class="tagrow">
          <div class="cats" role="group" aria-label="活动分类">
            <button type="button" aria-pressed="true">全部</button>
            <button type="button" aria-pressed="false"><span data-icon="music"></span>文艺</button>
            <button type="button" aria-pressed="false"><span data-icon="ball"></span>运动</button>
            <button type="button" aria-pressed="false"><span data-icon="book"></span>学术</button>
            <button type="button" aria-pressed="false"><span data-icon="sprout"></span>公益</button>
            <button type="button" aria-pressed="false"><span data-icon="mountain"></span>户外</button>
          </div>
          <span class="found" role="status" aria-atomic="true"></span>
          <label class="sort">
            <select name="sort" aria-label="活动排序">
              <option value="soon">即将开始</option>
              <option value="seats">名额优先</option>
              <option value="open">报名中优先</option>
            </select>
            <span data-icon="down"></span>
          </label>
        </div>
      </form>
      <div class="grid" id="cards"></div>
      <template id="card">
        <a class="event">
          <span class="cover">
            <img alt="" loading="lazy">
            <span class="calendar" aria-hidden="true"><span></span><b></b></span>
          </span>
          <span class="eventBody">
            <span class="eventTop"><strong></strong><span class="status"></span></span>
            <span class="caption"><span></span><span><time></time></span><span></span></span>
          </span>
          <span class="seats"></span>
          <span class="jump" aria-hidden="true" data-icon="right"></span>
        </a>
      </template>
      <noscript>请在浏览器中启用 JavaScript 以查看活动。</noscript>
    </section>
  </main>
  <%@ include file="/WEB-INF/jspf/footer.jspf" %>
</body>
</html>
