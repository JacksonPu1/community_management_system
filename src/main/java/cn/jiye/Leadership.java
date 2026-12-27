package cn.jiye;

import java.sql.SQLException;
import static cn.jiye.Problem.*;
import static cn.jiye.Sql.row;

/** 学生任职保留学生账号，工作台权限由 clubs.leader_id 实时决定。 */
final class Leadership {
    final Sql db;
    final Input in;
    final Identity actor;
    Leadership(Sql db,Input in,Identity actor) {this.db=db;this.in=in;this.actor=actor;}
    Row apply() throws SQLException {
        actor.need("student");
        long club=in.id("clubId");
        String why=in.need("reason","申请理由",300),plan=in.need("plan","工作计划",500);
        if (db.exists("SELECT 1 FROM clubs WHERE leader_id=?",actor.id())) throw conflict("你已担任社团负责人。");
        if (db.exists("SELECT 1 FROM leader_applications WHERE student_id=? AND status='PENDING'",actor.id()))
            throw conflict("你已有一份待审核申请。");
        Row c=db.one("SELECT leader_id FROM clubs WHERE id=? AND status='ACTIVE' FOR SHARE",club);
        if (c==null) throw bad("clubId","请选择已启用的社团。");
        long id=db.insert("INSERT INTO leader_applications(student_id,club_id,prior_leader_id,reason,plan) VALUES(?,?,?,?,?)",
            actor.id(),club,c.num("leader_id"),why,plan);
        return row("id",id);
    }
    Row withdraw() throws SQLException {
        actor.need("student");
        long id=in.id("applicationId");
        if(db.update("UPDATE leader_applications SET status='WITHDRAWN',withdrawn_at=NOW() WHERE id=? AND student_id=? AND status='PENDING'",
            id,actor.id())!=1) throw conflict("只能撤回本人待审核的申请。");
        return row("id",id);
    }
    Row review() throws SQLException {
        actor.need("admin");
        long id=in.id("applicationId");
        String decision=in.decision("decision");
        boolean approve=decision.equals("APPROVED");
        String comment=in.text("comment","驳回意见",300,!approve);
        Row r=db.one("SELECT student_id,club_id,prior_leader_id FROM leader_applications WHERE id=? AND status='PENDING' FOR UPDATE",id);
        if(r==null) throw conflict("申请已处理或已撤回。");
        long student=r.num("student_id");
        if(approve) {
            if (!db.exists("SELECT 1 FROM users WHERE id=? AND status='ACTIVE' AND role='STUDENT' FOR UPDATE",student))
                throw conflict("申请人已停用或身份已更改。");
            if (db.exists("SELECT 1 FROM clubs WHERE leader_id=?",student)) throw conflict("申请人已担任社团负责人。");
            if (db.update("UPDATE clubs SET leader_id=?,version=version+1 WHERE id=? AND status='ACTIVE' AND leader_id=?",
                student,r.num("club_id"),r.num("prior_leader_id"))!=1)
                throw conflict("社团已停用或负责人已变更。请驳回申请并说明原因。");
        }
        db.update("UPDATE leader_applications SET status=?,reviewer_id=?,reviewed_at=NOW(),comment=? WHERE id=?",
            decision,actor.id(),comment,id);
        return row("id",id,"clubId",r.num("club_id"));
    }
}
