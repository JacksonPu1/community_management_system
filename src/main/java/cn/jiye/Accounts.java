package cn.jiye;

import java.sql.SQLException;
import java.util.Locale;
import static cn.jiye.Sql.row;
import static cn.jiye.Problem.*;

final class Accounts {
    private final Sql db;
    private final Input in;
    private final Identity actor;
    Accounts(Sql db,Input in,Identity actor){this.db=db;this.in=in;this.actor=actor;}

    private String username() {
        String name=in.need("username","用户名",50);
        if (!name.matches("[\\p{L}\\p{N}_.@-]+")) throw bad("username","用户名可使用文字、数字、点、下划线、@ 和连字符。");
        return name;
    }
    private String studentNo() {
        String no=in.need("studentNo","学号",30);
        if (!no.matches("[a-zA-Z0-9_-]+")) throw bad("studentNo","学号可使用数字、字母、下划线或连字符。");
        return no;
    }
    private void unique(String username,String studentNo,long except) throws SQLException {
        if (db.exists("SELECT 1 FROM users WHERE username=? AND id<>?",username,except))
            throw new Problem(409,"用户名已存在，请换一个。","username");
        if (studentNo!=null && db.exists("SELECT 1 FROM users WHERE student_no=? AND id<>?",studentNo,except))
            throw new Problem(409,"该学号已注册。","studentNo");
    }
    Identity login(boolean signup) throws SQLException {
        if(actor.id()!=0) throw conflict("已有账号登录，请先退出。");
        String name=username();
        String pass=in.password(signup);
        String role=signup?"student":in.role().toLowerCase(Locale.ROOT);
        if(signup) {
            String real=in.need("realName","姓名",50), no=studentNo();
            unique(name,no,0);
            db.insert("INSERT INTO users(username,real_name,student_no,password_hash,role) VALUES(?,?,?,?,'STUDENT')",
                    name,real,no,Passwords.hash(pass));
        }
        Row u=db.one("SELECT id,username,password_hash,real_name,student_no,role,status,auth_version FROM users WHERE username=? FOR SHARE",name);
        boolean verified=signup || (u!=null && Passwords.verify(pass,u.str("password_hash")));
        if (u==null) Passwords.hash(pass);
        Identity logged=verified?Identity.resolve(db,u,role,0):null;
        if (logged==null) throw new Problem(401,"身份、用户名或密码不匹配，或账号已停用。");
        return logged;
    }
    private Row userForEdit(long id) throws SQLException {
        Row u=db.one("SELECT id,role,status,student_no,version FROM users WHERE id=? FOR UPDATE",id);
        if (u==null) throw missing("账号");
        sameVersion(u,in);
        return u;
    }
    private void leader(long id,boolean existing) throws SQLException {
        Row candidate=db.one("SELECT role,status FROM users WHERE id=? FOR SHARE",id);
        if (candidate==null || !"ACTIVE".equals(candidate.str("status")) ||
            !("LEADER".equals(candidate.str("role")) || (existing && "STUDENT".equals(candidate.str("role")))))
            throw bad("leaderId","请选择已启用的社团负责人。");
    }
    private String nextStatus(Row item) {
        String desired=in.get("status");
        if (!desired.equals("ACTIVE") && !desired.equals("INACTIVE")) throw bad("status","账号或社团状态无效。");
        if (desired.equals(item.str("status"))) throw conflict("状态已经更改，请刷新后再操作。");
        return desired;
    }
    Row users() throws SQLException {
        actor.need("admin");
        long id=in.optionalId("id");
        Row old=id>0?userForEdit(id):null;
        if ("status".equals(in.get("action"))) {
            require(old!=null && id!=actor.id());
            String status=nextStatus(old);
            if (status.equals("INACTIVE") && db.exists("SELECT 1 FROM clubs WHERE leader_id=? FOR UPDATE",id)) {
                long replacement=in.id("replacementId");
                require(replacement!=id);
                leader(replacement,false);
                db.update("UPDATE clubs SET leader_id=?,version=version+1 WHERE leader_id=?",replacement,id);
            }
            db.update("UPDATE users SET status=?,auth_version=auth_version+1,version=version+1 WHERE id=?",status,id);
            return row("id",id);
        }
        if (!in.get("action").equals("save")) throw bad("action","未知的账号操作。");
        String username=username(), name=in.need("realName","姓名",50), role=in.role();
        String no=role.equals("STUDENT")?studentNo():null;
        unique(username,no,id);
        if (old==null) {
            id=db.insert("INSERT INTO users(username,real_name,student_no,role,password_hash) VALUES(?,?,?,?,?)",
                    username,name,no,role,Passwords.hash(in.password(true)));
        } else {
            boolean changed=!old.str("role").equals(role);
            if (changed && (actor.id()==id || db.exists("SELECT 1 FROM clubs WHERE leader_id=?",id)
                || db.exists("SELECT 1 FROM registrations WHERE student_id=?",id)
                || db.exists("SELECT 1 FROM leader_applications WHERE student_id=? AND status='PENDING'",id)))
                throw conflict("请保留当前角色。该账号正在使用、仍有任职、报名记录或待处理的申请。");
            if (!old.str("student_no").isEmpty() && no!=null && !old.str("student_no").equals(no))
                throw bad("studentNo","绑定的学号不能修改。");
            db.update("UPDATE users SET username=?,real_name=?,student_no=COALESCE(?,student_no),role=?,auth_version=auth_version+?,version=version+1 WHERE id=?",
                    username,name,no,role,changed?1:0,id);
        }
        return row("id",id);
    }
    Row clubs() throws SQLException {
        actor.need("admin");
        long id=in.optionalId("id");
        Row old=null;
        if (id>0) {
            old=db.one("SELECT id,status,leader_id,version FROM clubs WHERE id=? FOR UPDATE",id);
            if (old==null) throw missing("社团");
            sameVersion(old,in);
        }
        if ("status".equals(in.get("action"))) {
            if(old==null) throw missing("社团");
            db.update("UPDATE clubs SET status=?,version=version+1 WHERE id=?",nextStatus(old),id);
        } else if ("save".equals(in.get("action"))) {
            String name=in.need("name","社团名称",100), cat=in.category();
            String desc=in.text("description","社团简介",4000,false),contact=in.text("contact","联系方式",100,false);
            long lead=in.id("leaderId");
            leader(lead,old!=null && lead==old.num("leader_id"));
            if (db.exists("SELECT 1 FROM clubs WHERE name=? AND id<>?",name,id)) throw bad("name","已存在同名社团。");
            if(old==null) id=db.insert("INSERT INTO clubs(name,category,description,contact,leader_id) VALUES(?,?,?,?,?)",name,cat,desc,contact,lead);
            else db.update("UPDATE clubs SET name=?,category=?,description=?,contact=?,leader_id=?,version=version+1 WHERE id=?",name,cat,desc,contact,lead,id);
        } else throw bad("action","未知的社团操作。");
        return row("id",id);
    }
    Row profile() throws SQLException {
        actor.need("leader");
        long id=in.id("clubId");
        String desc=in.need("description","社团简介",4000),contact=in.need("contact","联系方式",100);
        int n=db.update("UPDATE clubs SET description=?, contact=?, version=version+1 WHERE id=? AND leader_id=? AND version=?",
                desc,contact,id,actor.id(),in.id("version"));
        if(n!=1) throw conflict("社团归属或资料已更新，请刷新后重试。");
        return row("id",id,"version",in.id("version")+1);
    }
    Row password() throws SQLException {
        if(actor.id()==0) throw new Problem(401,"请先登录。");
        Row u=db.one("SELECT password_hash FROM users WHERE id=? FOR UPDATE",actor.id());
        String next=in.password(true),previous=in.raw("previous");
        if (previous.length()>128 || !Passwords.verify(previous,u.str("password_hash")))
            throw bad("previous","原密码不正确。");
        if (previous.equals(next)) throw bad("password","请设置与原密码不同的新密码。");
        db.update("UPDATE users SET password_hash=?, auth_version=auth_version+1,version=version+1 WHERE id=?",Passwords.hash(next),actor.id());
        return row();
    }
}
