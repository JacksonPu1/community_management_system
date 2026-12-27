package cn.jiye;

import java.sql.SQLException;
import java.util.*;
import static cn.jiye.Problem.*;
import static cn.jiye.Sql.row;

/** 活动、审核与总结。先锁定目标活动，再检查归属、状态和当前时间。 */
final class Activities {
    private final Sql db;
    private final Input in;
    private final Identity actor;
    Activities(Sql db,Input in,Identity actor) {this.db=db;this.in=in;this.actor=actor;}

    private Row club(long id,boolean owner,boolean enabled) throws SQLException {
        Row c=db.one("SELECT id,leader_id,status FROM clubs WHERE id=? FOR SHARE",id);
        if(c==null) throw missing("社团");
        if(owner) require(c.num("leader_id")==actor.id());
        if(enabled && !"ACTIVE".equals(c.str("status"))) throw conflict("社团已停用，暂时不能执行此操作。");
        return c;
    }
    private Row lock(boolean owner,boolean enabled) throws SQLException {
        String key=!owner && in.get("id").isEmpty() ? "activityId" : "id";
        Row a=db.one("SELECT * FROM activities WHERE id=? FOR UPDATE",in.id(key));
        if(a==null) throw missing("活动");
        club(a.num("club_id"),owner,enabled);
        return a;
    }
    private Row fields() {
        String title=in.need("title","活动名称",150), category=in.category();
        String location=in.need("location","地点",200), desc=in.need("description","活动简介",8000);
        long capacity;
        try { capacity=Long.parseLong(in.get("capacity")); }
        catch(NumberFormatException e) {capacity=0;}
        if(capacity<1 || capacity>Integer.MAX_VALUE) throw bad("capacity","请输入 1 到 2147483647 之间的整数。");
        String open=in.time("signupStart"), close=in.time("signupDeadline"), start=in.time("startTime"), end=in.time("endTime");
        if(open.compareTo(close)>=0) throw bad("signupDeadline","报名截止须晚于报名开始。");
        if(close.compareTo(start)>0) throw bad("signupDeadline","报名截止不得晚于活动开始。");
        if(start.compareTo(end)>=0) throw bad("endTime","活动结束须晚于开始时间。");
        return row("title",title,"category",category,"location",location,"capacity",capacity,"description",desc,
                   "signup_start",open,"signup_deadline",close,"start_time",start,"end_time",end);
    }
    private int cover(String category) {
        return switch(category) {case "文艺"->1;case "运动"->2;case "学术"->4;case "公益"->5;case "户外"->6;default->0;};
    }
    Row save(boolean create) throws SQLException {
        actor.need("leader");
        Row values=fields();
        long id;
        Object[] args={values.get("title"),values.get("category"),values.get("location"),values.get("capacity"),
            values.get("description"),values.get("signup_start"),values.get("signup_deadline"),values.get("start_time"),
            values.get("end_time"),cover(values.str("category")),null,null};
        if(create) {
            long clubId=in.id("clubId");
            club(clubId,true,true);
            args[10]=clubId;
            args[11]=actor.id();
            id=db.insert("""
                INSERT INTO activities(title,category,location,capacity,description,signup_start,signup_deadline,
                                       start_time,end_time,cover_index,club_id,created_by)
                VALUES(?,?,?,?,?,?,?,?,?,?,?,?)
                """,args);
        } else {
            Row a=lock(true,false);
            sameVersion(a,in);
            id=a.num("id");
            if(!Set.of("DRAFT","REJECTED").contains(a.str("status"))) throw conflict("只有草稿和已驳回的活动可以修改。");
            boolean changed=values.keySet().stream().anyMatch(k->!a.str(k).equals(values.str(k)));
            if(a.str("status").equals("REJECTED") && !a.yes("edited") && !changed)
                throw conflict("请根据驳回意见修改活动，再重新提交。");
            if(a.str("category").equals(values.str("category"))) args[9]=a.num("cover_index");
            args[10]=id;
            args[11]=a.num("version");
            int n=db.update("""
                UPDATE activities SET title=?,category=?,location=?,capacity=?,description=?,signup_start=?,
                   signup_deadline=?,start_time=?,end_time=?,cover_index=?,edited=TRUE,version=version+1
                WHERE id=? AND version=? AND status IN ('DRAFT','REJECTED')
                """,args);
            if(n!=1) throw conflict("活动已更新，请刷新。");
        }
        return row("id",id);
    }
    Row change(String action) throws SQLException {
        actor.need("leader");
        Row a=lock(true,action.equals("submit"));
        sameVersion(a,in);
        long id=a.num("id");
        int n=switch(action) {
            case "submit" -> {
                if(a.str("signup_deadline").compareTo(Sql.stamp())<=0) throw conflict("报名已截止，请修改日期后再提交。");
                yield db.update("""
                   UPDATE activities SET status='PENDING', revision=revision+1, version=version+1,edited=FALSE
                    WHERE id=? AND (status='DRAFT' OR (status='REJECTED' AND edited=TRUE))
                   """,id);
            }
            case "delete" -> db.update("""
                   DELETE FROM activities WHERE id=? AND status='DRAFT' AND revision=0
                      AND NOT EXISTS (SELECT 1 FROM registrations WHERE activity_id=?)
                      AND NOT EXISTS (SELECT 1 FROM activity_reviews WHERE activity_id=?)
                   """,id,id,id);
            case "cancel" -> db.update("""
                   UPDATE activities SET status='CANCELLED',version=version+1
                    WHERE id=? AND status='PUBLISHED' AND start_time>NOW()
                   """,id);
            default -> throw bad("action","未知活动操作。");
        };
        if(n!=1) throw conflict("当前活动状态不允许此操作，请刷新后核对。");
        return row("id",id,"version",a.num("version")+1,"revision",a.num("revision")+(action.equals("submit")?1:0));
    }
    Row review() throws SQLException {
        actor.need("admin");
        String result=in.decision("result");
        boolean approve=result.equals("APPROVED");
        String comment=in.text("comment","驳回意见",500,!approve);
        Row a=lock(false,approve);
        long revision=in.id("revision");
        if (!a.str("status").equals("PENDING") || a.num("revision")!=revision) throw conflict("该版本已处理或已更新，请刷新页面。");
        if(approve && a.str("signup_deadline").compareTo(Sql.stamp())<=0) throw conflict("报名已截止，请驳回并要求重新排期。");
        long id=a.num("id");
        int n=db.update("UPDATE activities SET status=?,edited=FALSE,version=version+1 WHERE id=? AND status='PENDING' AND revision=?",
                approve?"PUBLISHED":"REJECTED",id,revision);
        if(n!=1) throw conflict("该版本已处理。");
        db.insert("INSERT INTO activity_reviews(activity_id,revision,reviewer_id,result,comment) VALUES(?,?,?,?,?)",
                id,revision,actor.id(),result,comment);
        return row("id",id,"revision",revision);
    }
    Row summary() throws SQLException {
        actor.need("leader");
        Row a=lock(true,false);
        if (!a.str("status").equals("PUBLISHED") || a.str("end_time").compareTo(Sql.stamp())>0)
            throw conflict("活动结束后才可提交总结。");
        String summary=in.need("summary","活动总结",4000);
        long id=a.num("id"),v=in.optionalId("summaryVersion");
        if(v==0) db.insert("INSERT INTO activity_summaries(activity_id,summary,submitted_by) VALUES(?,?,?)",id,summary,actor.id());
        else if (db.update("""
            UPDATE activity_summaries SET summary=?,submitted_by=?,submitted_at=NOW(),version=version+1
              WHERE activity_id=? AND version=?
            """,summary,actor.id(),id,v)!=1) throw conflict("总结已更新，请刷新后再编辑。");
        return row("id",id,"version",v+1,"submittedAt",Sql.stamp());
    }
}
