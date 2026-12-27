package cn.jiye;

import com.google.gson.*;
import java.io.*;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.sql.*;
import java.util.*;
import javax.servlet.*;
import javax.servlet.annotation.WebFilter;
import javax.servlet.http.*;
import static cn.jiye.Sql.row;

/** JSP 使用相同的服务端身份与查询。页面首次加载时发送本人可见的数据和防伪令牌。 */
@WebFilter("/*")
public final class Gate implements Filter {
    // Gson 默认转义 < > &，页面 JSON 不能提前结束 script 元素。
    static final Gson JSON=new GsonBuilder().serializeNulls().create();
    private static final Set<String> LEADER=Set.of("leader","club-activity","activity-form","participants","club-profile");
    private static final Set<String> ADMIN=Set.of("admin","review","admin-users","admin-clubs","admin-activities","admin-stats","admin-applications");
    static boolean isLeaderPage(String page) {return LEADER.contains(page);}
    static String roleFor(String page) {
        if(LEADER.contains(page)) return "leader";
        if(ADMIN.contains(page)) return "admin";
        return switch(page) {
            case "my-registration","leader-apply" -> "student";
            case "index","detail","login","register" -> "";
            default -> throw Problem.missing("页面");
        };
    }
    static String token(HttpSession session) {
        synchronized(session) {
            String s=(String)session.getAttribute("csrf");
            if(s==null) {s=Passwords.random(32);session.setAttribute("csrf",s);}
            return s;
        }
    }
    static void send(HttpServletResponse res,int code,Row data) throws IOException {
        res.setStatus(code);
        res.setContentType("application/json;charset=UTF-8");
        res.getWriter().write(JSON.toJson(data));
    }
    static Problem sqlError(ServletContext context,SQLException error) {
        int code=error.getErrorCode();
        if(code==1062) return Problem.conflict("这条记录已存在或已提交，请刷新核对后再试。");
        if(code==1213 || code==1205) return Problem.conflict("其他人正在更新这条记录，请稍后刷新再试。");
        if(code==1451) return Problem.conflict("此记录已有关联数据，无法删除。");
        context.log("Jiye JDBC error SQLState="+error.getSQLState()+" code="+code,error);
        if(error.getSQLState()!=null && error.getSQLState().startsWith("08") || error.getCause() instanceof SQLException)
            return new Problem(503,"数据库连接暂时不可用，请检查集野数据库服务后刷新。");
        return new Problem(500,"暂时无法完成请求，请稍后重试。");
    }
    private static void errorPage(HttpServletRequest req,HttpServletResponse res,Problem e) throws IOException {
        res.setStatus(e.status);
        res.setContentType("text/html;charset=UTF-8");
        String header=switch(e.status) {case 403->"当前身份无法访问";case 404->"未找到页面";case 503->"服务暂时不可用";default->"请求未完成";};
        String homepage=req.getContextPath()+"/index.jsp";
        String safe=e.getMessage().replace("&","&amp;").replace("<","&lt;").replace(">","&gt;");
        res.getWriter().write("<!doctype html><html lang='zh-CN'><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'>"+
            "<title>"+header+" · 集野</title><link rel='stylesheet' href='"+req.getContextPath()+"/assets/css/common.css'>"+
            "<main class='notice'><h1>"+header+"</h1><p>"+safe+"</p><a class='btn primary' href='"+homepage+"'>返回首页</a></main></html>");
    }
    @Override public void doFilter(ServletRequest request,ServletResponse response,FilterChain chain)
        throws ServletException, IOException {
        var req=(HttpServletRequest)request;
        var res=(HttpServletResponse)response;
        String path=req.getServletPath();
        req.setCharacterEncoding("UTF-8");
        res.setHeader("X-Content-Type-Options","nosniff");
        res.setHeader("Referrer-Policy","same-origin");
        res.setHeader("X-Frame-Options","DENY");
        res.setHeader("Content-Security-Policy","default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; script-src 'self'");
        if(path.startsWith("/assets/")) {
            res.setHeader("Cache-Control","no-cache");
            chain.doFilter(req,res);
            return;
        }
        res.setHeader("Cache-Control","no-store");
        res.setCharacterEncoding("UTF-8");
        if("jiye-api".equals(req.getHttpServletMapping().getServletName())) {
            if("POST".equals(req.getMethod())) {
                HttpSession s=req.getSession(false);
                if(s==null || !token(s).equals(req.getHeader("X-CSRF-Token"))) {
                    send(res,403,row("ok",false,"message","页面已过期，请刷新后重新操作。","field","")); return;
                }
                if (req.getContentLengthLong()>65536 || req.getQueryString()!=null ||
                    req.getContentType()==null || !req.getContentType().toLowerCase(Locale.ROOT).startsWith("application/x-www-form-urlencoded")) {
                    send(res,400,row("ok",false,"message","请使用标准表单提交，内容不能超过 64 KB。","field",""));return;
                }
            }
            chain.doFilter(req,res);
            return;
        }
        if (path.equals("/") || path.isEmpty()) {res.sendRedirect(req.getContextPath()+"/index.jsp");return;}
        if (!path.endsWith(".jsp")) {res.sendError(404);return;}
        if (!Set.of("GET","HEAD").contains(req.getMethod())) {res.sendError(405);return;}
        String page=path.substring(path.lastIndexOf('/')+1,path.length()-4);
        HttpSession session=req.getSession();
        try {
            String role=roleFor(page);
            Row view=Sql.transaction(req.getServletContext(),false,db->{
                Identity actor=Identity.current(db,session,false);
                if(!role.isEmpty()) actor.need(role);
                Row data=new Catalog(db,actor,new Input(req)).page(page,false);
                // 新账号的权限版本为 1。改密后版本递增，提醒无需读取原口令。
                if (page.equals("admin")) data.put("initialPassword",actor.authVersion()==1);
                return data;
            });
            view.put("csrf",token(session));
            String pref="student";
            if(req.getCookies()!=null) for(Cookie c:req.getCookies())
                if(c.getName().equals("jiye_role") && Set.of("student","admin","leader").contains(c.getValue())) pref=c.getValue();
            view.put("preferredRole",pref);
            req.setAttribute("pageData",JSON.toJson(view));
        } catch (Problem e) {
            if (e.status==401) {
                StringBuilder url=new StringBuilder(req.getContextPath()+"/pages/login.jsp?next="+page);
                for(String key:List.of("id","revision","from")) {
                    String value=req.getParameter(key);
                    if(value!=null && value.length()<32) url.append('&').append(key).append('=').append(URLEncoder.encode(value,StandardCharsets.UTF_8));
                }
                res.sendRedirect(url.toString());
            } else errorPage(req,res,e);
            return;
        } catch(SQLException ex) {
            errorPage(req,res,sqlError(req.getServletContext(),ex));return;
        }
        chain.doFilter(req,res);
    }
}
