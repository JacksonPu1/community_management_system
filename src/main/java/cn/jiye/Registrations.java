package cn.jiye;

import java.sql.SQLException;
import static cn.jiye.Problem.*;
import static cn.jiye.Sql.row;

/** 报名、取消、签到对同一活动串行校验，名额不保存在浏览器或另一个计数字段。 */
final class Registrations {
    private final Sql db;
    private final Input in;
    private final Identity actor;
    Registrations(Sql db,Input in,Identity actor) {this.db=db;this.in=in;this.actor=actor;}
    private Row lock(long id) throws SQLException {
        Row a=db.one("""
          SELECT id,club_id,status,signup_start,signup_deadline,start_time,end_time,capacity
            FROM activities WHERE id=? FOR UPDATE
          """,id);
        if (a==null || !a.str("status").equals("PUBLISHED")) throw missing("可操作的活动");
        return a;
    }
    private long count(long id) throws SQLException {
        return db.one("SELECT COUNT(*) AS total FROM registrations WHERE activity_id=? AND status IN ('REGISTERED','PRESENT')",id).num("total");
    }
    Row apply(boolean cancel) throws SQLException {
        actor.need("student");
        long id=in.id("activityId");
        Row activity=lock(id);
        if (!cancel && !db.exists("SELECT 1 FROM clubs WHERE id=? AND status='ACTIVE' FOR SHARE",activity.num("club_id")))
            throw conflict("该社团当前暂停报名。");
        String now=Sql.stamp();
        if(now.compareTo(activity.str("signup_start"))<0) throw conflict("报名尚未开始。");
        if(now.compareTo(activity.str("signup_deadline"))>=0) throw conflict("报名已经截止。");
        Row old=db.one("SELECT id,status FROM registrations WHERE activity_id=? AND student_id=? FOR UPDATE",id,actor.id());
        long registrationId=old==null?0:old.num("id");
        if(cancel) {
            if (old==null || !old.str("status").equals("REGISTERED")) throw conflict("没有可取消的报名记录。");
            db.update("UPDATE registrations SET status='CANCELLED',cancelled_at=NOW() WHERE id=?",registrationId);
        } else {
            if(old!=null && !old.str("status").equals("CANCELLED")) throw conflict("你已经报名，请勿重复提交。");
            if(count(id)>=activity.num("capacity")) throw conflict("活动名额已满。");
            if(old==null)
                registrationId=db.insert("INSERT INTO registrations(activity_id,student_id) VALUES(?,?)",id,actor.id());
            else
                db.update("UPDATE registrations SET status='REGISTERED',registered_at=NOW(),cancelled_at=NULL WHERE id=?",registrationId);
        }
        return row("activityId",id,"registrationId",registrationId,"registered",count(id),"now",now,
            "state",cancel?"已取消报名":"已报名");
    }
    Row checkin() throws SQLException {
        actor.need("leader");
        long id=in.id("activityId"), rid=in.id("registrationId");
        Row activity=lock(id);
        require(db.exists("SELECT 1 FROM clubs WHERE id=? AND leader_id=? FOR SHARE",activity.num("club_id"),actor.id()));
        String now=Sql.stamp();
        if (now.compareTo(activity.str("start_time"))<0 || now.compareTo(activity.str("end_time"))>=0)
            throw conflict("请在活动进行时签到。");
        if (db.update("""
            UPDATE registrations SET status='PRESENT',checked_in_at=NOW(),checked_in_by=?
             WHERE id=? AND activity_id=? AND status='REGISTERED'
            """,actor.id(),rid,id)!=1) throw conflict("该记录已签到、已取消或不属于当前活动。");
        return row("registrationId",rid,"time",now,"state","已签到");
    }
}
