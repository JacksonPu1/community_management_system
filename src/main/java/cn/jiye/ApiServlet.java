package cn.jiye;

import java.io.*;
import java.sql.*;
import java.util.*;
import javax.servlet.annotation.WebServlet;
import javax.servlet.http.*;
import static cn.jiye.Sql.row;

@WebServlet(name="jiye-api", urlPatterns={
    "/session","/login","/logout","/register","/account/password",
    "/activities","/activity","/registration/apply","/registration/cancel","/my/registrations",
    "/club/select","/club/activities","/club/activity","/club/participants","/club/checkin","/club/profile","/club/summary",
    "/activity/create","/activity/update","/activity/delete","/activity/submit","/activity/cancel",
    "/admin/activities","/admin/review","/admin/clubs","/admin/users","/admin/stats",
    "/leader-applications","/leader-applications/mine","/leader-applications/withdraw",
    "/admin/leader-applications","/admin/leader-applications/review"})
public final class ApiServlet extends HttpServlet {
    private static String view(String path) {
        return switch(path) {
            case "/activities"->"index"; case "/activity"->"detail";
            case "/my/registrations"->"my-registration"; case "/club/activities"->"leader";
            case "/club/activity"->"club-activity"; case "/club/participants"->"participants";
            case "/club/profile"->"club-profile"; case "/admin/activities"->"admin-activities";
            case "/admin/clubs"->"admin-clubs";case "/admin/users"->"admin-users";
            case "/admin/stats"->"admin-stats";case "/admin/review"->"review";
            case "/leader-applications/mine"->"leader-apply"; case "/admin/leader-applications"->"admin-applications";
            default->throw new Problem(405,"此地址不支持查询。");
        };
    }
    private record Outcome(Row data,Identity login) {
        Outcome(Row data){this(data,null);}
    }
    private Outcome route(Sql db,Input in,HttpSession session,boolean post) throws SQLException {
        String path=in.req.getServletPath();
        Identity who=Identity.current(db,session,post);
        if (!post) {
            if(path.equals("/session")) return new Outcome(row("user",who.user(),"role",who.role(),"clubId",who.clubId(),"now",Sql.stamp()));
            String page=view(path), role=Gate.roleFor(page);
            if(!role.isEmpty()) who.need(role);
            return new Outcome(new Catalog(db,who,in).page(page,true));
        }
        var accounts=new Accounts(db,in,who);
        if(path.equals("/login") || path.equals("/register")) {
            Identity identity=accounts.login(path.equals("/register"));
            return new Outcome(row("user",identity.user(),"role",identity.role()),identity);
        }
        if(path.equals("/club/select")) {
            Identity next=who.choose(db,in.id("clubId"));
            return new Outcome(row("clubId",next.clubId()),next);
        }
        var events=new Activities(db,in,who);
        var applications=new Leadership(db,in,who);
        var roster=new Registrations(db,in,who);
        return new Outcome(switch(path) {
            case "/account/password" -> accounts.password();
            case "/admin/users" -> accounts.users();
            case "/admin/clubs" -> accounts.clubs();
            case "/club/profile" -> accounts.profile();
            case "/activity/create","/activity/update" -> events.save(path.endsWith("create"));
            case "/activity/delete","/activity/cancel","/activity/submit" -> events.change(path.substring(path.lastIndexOf('/')+1));
            case "/admin/review" -> events.review();
            case "/club/summary" -> events.summary();
            case "/registration/apply","/registration/cancel" -> roster.apply(path.endsWith("cancel"));
            case "/club/checkin" -> roster.checkin();
            case "/leader-applications" -> applications.apply();
            case "/leader-applications/withdraw" -> applications.withdraw();
            case "/admin/leader-applications/review" -> applications.review();
            default -> throw new Problem(405,"此地址不支持提交。");
        });
    }
    @Override protected void doGet(HttpServletRequest req,HttpServletResponse res) throws IOException {handle(req,res,false);}
    @Override protected void doPost(HttpServletRequest req,HttpServletResponse res) throws IOException {handle(req,res,true);}

    private void handle(HttpServletRequest req,HttpServletResponse res,boolean post) throws IOException {
        String path=req.getServletPath();
        HttpSession session=req.getSession();
        try {
            if(post && path.equals("/logout")) {
                session.invalidate();
                Gate.send(res,200,row("ok",true,"data",row()));return;
            }
            // 只有数据库事务成功提交后才建立登录状态，避免注册回滚留下会话。
            Outcome out=Sql.transaction(getServletContext(),post,db->route(db,new Input(req),session,post));
            if (out.login!=null) {
                if(!path.equals("/club/select")) {
                    req.changeSessionId();
                    session.removeAttribute("csrf");
                    String cookiePath=req.getContextPath().isEmpty()?"/":req.getContextPath();
                    res.addHeader("Set-Cookie","jiye_role="+out.login.role()+"; Path="+cookiePath+
                        "; Max-Age=2592000; HttpOnly; SameSite=Lax"+(req.isSecure()?"; Secure":""));
                }
                out.login.store(session);
            }
            if(post && path.equals("/account/password")) {
                session.invalidate();
                Gate.send(res,200,row("ok",true,"data",out.data)); return;
            }
            Gate.send(res,200,row("ok",true,"data",out.data,"csrf",Gate.token(session)));
        } catch (Problem ex) {reject(res,ex);}
        catch (SQLException ex) {reject(res,Gate.sqlError(getServletContext(),ex));}
        catch (RuntimeException ex) {
            getServletContext().log("Failed to handle "+path,ex);
            reject(res,new Problem(500,"无法完成本次操作，请稍后重试。"));
        }
    }
    private void reject(HttpServletResponse res,Problem ex) throws IOException {
        Gate.send(res,ex.status,row("ok",false,"message",ex.getMessage(),"field",ex.field));
    }
}
