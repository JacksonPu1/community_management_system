package cn.jiye;

import java.sql.SQLException;
import static cn.jiye.Problem.*;
import static cn.jiye.Sql.row;

/** 创建、移交和审批共用同一套任职规则。所有写入均在调用方的事务内完成。 */
final class Leadership {
    final Sql db;
    final Input in;
    final Identity actor;
    Leadership(Sql db,Input in,Identity actor) {this.db=db;this.in=in;this.actor=actor;}

    private static void lockCandidate(Sql db,long student,boolean approval) throws SQLException {
        Row u=db.one("SELECT role,status,is_leader FROM users WHERE id=? FOR UPDATE",student);
        if (u==null || !"ACTIVE".equals(u.str("status")) || !"STUDENT".equals(u.str("role"))) {
            if (approval) throw conflict("申请人已停用或身份已更改。");
            throw bad("leaderId","请选择已启用的学生账号。");
        }
        if (approval) {
            if (u.yes("is_leader") || db.exists("SELECT 1 FROM clubs WHERE leader_id=?",student))
                throw conflict("申请人已担任社团负责人。");
        } else if (db.exists("SELECT 1 FROM leader_applications WHERE student_id=? AND status='PENDING'",student)) {
            throw conflict("该学生有待审核的社团申请，请先处理申请。");
        }
    }

    // 任职多社团时保留之前的主社团。首次任职或主社团移交后才重新选取。
    private static void ensurePrimary(Sql db,long student) throws SQLException {
        db.update("""
            UPDATE users SET leader_club_id=(SELECT MIN(id) FROM clubs WHERE leader_id=?)
            WHERE id=? AND leader_club_id IS NULL
            """,student,student);
    }

    static long createClub(Sql db,long student,String name,String category,String description,String contact,
                           boolean approval) throws SQLException {
        lockCandidate(db,student,approval);
        if (db.exists("SELECT 1 FROM clubs WHERE name=?",name)) {
            if (approval) throw conflict("同名社团已存在，请驳回并提示申请人修改名称。");
            throw bad("name","已存在同名社团。");
        }
        long id=db.insert("INSERT INTO clubs(name,category,description,contact,leader_id) VALUES(?,?,?,?,?)",
                name,category,description,contact,student);
        ensurePrimary(db,student);
        return id;
    }

    // 仅停用账号时移交全部社团。复合外键要求先释放旧主社团，再更新社团归属。
    static void transfer(Sql db,long previous,long student,Long clubId,boolean approval) throws SQLException {
        require(previous!=student && (!approval || clubId!=null));
        db.list("SELECT id FROM users WHERE id IN (?,?) ORDER BY id FOR UPDATE",previous,student);
        lockCandidate(db,student,approval);
        if (clubId==null) {
            db.update("UPDATE users SET leader_club_id=NULL WHERE id=?",previous);
            db.update("UPDATE clubs SET leader_id=?,version=version+1 WHERE leader_id=?",student,previous);
        } else {
            db.update("UPDATE users SET leader_club_id=NULL WHERE id=? AND leader_club_id=?",previous,clubId);
            String active=approval ? " AND status='ACTIVE'" : "";
            if (db.update("UPDATE clubs SET leader_id=?,version=version+1 WHERE id=? AND leader_id=?"+active,
                    student,clubId,previous)!=1)
                throw conflict("社团已停用或负责人已变更，请刷新后核对。");
            ensurePrimary(db,previous);
        }
        ensurePrimary(db,student);
    }

    Row apply() throws SQLException {
        actor.need("student");
        String kind=in.get("kind");
        String why=in.need("reason","申请理由",300),plan=in.need("plan","工作计划",500);
        if (db.exists("SELECT 1 FROM clubs WHERE leader_id=?",actor.id())) throw conflict("你已担任社团负责人。");
        if (db.exists("SELECT 1 FROM leader_applications WHERE student_id=? AND status='PENDING'",actor.id()))
            throw conflict("你已有一份待审核申请。");
        if ("create".equals(kind)) {
            if (!in.get("clubId").isEmpty()) throw bad("clubId","建社申请不能指定已有社团。");
            String name=in.need("clubName","社团名称",100),category=in.category();
            String description=in.need("description","社团简介",4000);
            String contact=in.text("contact","联系方式",100,false);
            if (db.exists("SELECT 1 FROM clubs WHERE name=?",name)) throw bad("clubName","已有同名社团，请修改名称。");
            long id=db.insert("""
                INSERT INTO leader_applications(student_id,proposed_name,proposed_category,proposed_description,proposed_contact,reason,plan)
                VALUES(?,?,?,?,?,?,?)
                """,actor.id(),name,category,description,contact,why,plan);
            return row("id",id);
        }
        if (!kind.isEmpty() && !"transfer".equals(kind)) throw bad("kind","请选择有效的申请类型。");
        long club=in.id("clubId");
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
        Row r=db.one("""
            SELECT student_id,club_id,prior_leader_id,proposed_name,proposed_category,proposed_description,proposed_contact
              FROM leader_applications WHERE id=? AND status='PENDING' FOR UPDATE
            """,id);
        if(r==null) throw conflict("申请已处理或已撤回。");
        long student=r.num("student_id");
        Long clubId=r.get("club_id")==null ? null : r.num("club_id");
        if(approve) {
            if (r.get("proposed_name")!=null) {
                clubId=createClub(db,student,r.str("proposed_name"),r.str("proposed_category"),
                        r.str("proposed_description"),r.str("proposed_contact"),true);
            } else {
                transfer(db,r.num("prior_leader_id"),student,clubId,true);
            }
        }
        db.update("UPDATE leader_applications SET status=?,reviewer_id=?,reviewed_at=NOW(),comment=?,club_id=? WHERE id=?",
            decision,actor.id(),comment,clubId,id);
        return row("id",id,"clubId",clubId);
    }
}
