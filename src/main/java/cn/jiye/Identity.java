package cn.jiye;

import java.io.Serializable;
import java.sql.SQLException;
import java.util.Locale;
import javax.servlet.http.HttpSession;

import static cn.jiye.Sql.row;

/** 信息来自数据库。Session 中只保存 ID、登录身份、权限版本和当前选择的社团。 */
record Identity(long id,String role,long authVersion,long clubId,Row user) {
    private record State(long id,String role,long version,long club) implements Serializable {}
    static Identity guest(){return new Identity(0,"guest",0,0,null);}
    boolean is(String expected) {return role.equals(expected);}
    void need(String expected) {
        if(id==0) throw new Problem(401,"请先登录。");
        if(!is(expected)) throw Problem.denied();
    }
    void store(HttpSession session) {session.setAttribute("member",new State(id,role,authVersion,clubId));}
    static Identity current(Sql db,HttpSession session,boolean lock) throws SQLException {
        if (session==null || !(session.getAttribute("member") instanceof State state)) return guest();
        Row u=db.one("SELECT id,username,real_name,student_no,role,status,auth_version FROM users WHERE id=?"+
                (lock?" FOR SHARE":""),state.id);
        Identity who=resolve(db,u,state.role,state.club);
        if(who==null || who.authVersion!=state.version) {
            session.removeAttribute("member");
            return guest();
        }
        return who;
    }
    static Identity resolve(Sql db,Row u,String role,long selected) throws SQLException {
        if(u==null || !u.str("status").equals("ACTIVE")) return null;
        String primary=u.str("role").toLowerCase(Locale.ROOT);
        long clubId=0;
        if(role.equals("leader")) {
            if(!primary.equals("leader") && !primary.equals("student")) return null;
            Row owned=db.one("SELECT id FROM clubs WHERE leader_id=? ORDER BY (id=?) DESC,id LIMIT 1",u.num("id"),selected);
            if (owned==null && !primary.equals("leader")) return null;
            if (owned!=null) clubId=owned.num("id");
        } else if (!role.equals(primary)) return null;
        Row profile=row("id",u.num("id"),"username",u.str("username"),"name",u.str("real_name"),
                "role",primary,"no",u.str("student_no"),"active",true);
        return new Identity(u.num("id"),role,u.num("auth_version"),clubId,profile);
    }
    Identity choose(Sql db,long club) throws SQLException {
        need("leader");
        Problem.require(db.exists("SELECT 1 FROM clubs WHERE id=? AND leader_id=? FOR SHARE",club,id));
        return new Identity(id,role,authVersion,club,user);
    }
}
