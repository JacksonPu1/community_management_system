package cn.jiye;

import java.sql.SQLException;
import java.util.*;
import java.util.stream.Collectors;
import static cn.jiye.Sql.row;

/** 按页面和权限读取投影。公开查询不取名单、学号、审核意见或账号表。 */
final class Catalog {
    private final Sql db;
    private final Identity who;
    private final Input in;
    private static final Map<String,String> STAGES=Map.of("DRAFT","草稿","PENDING","待审核","PUBLISHED","已发布",
        "REJECTED","已驳回","CANCELLED","已取消","APPROVED","已通过","WITHDRAWN","已撤回");
    private static final Map<String,String> REG=Map.of("PRESENT","已签到","REGISTERED","已报名","CANCELLED","已取消报名");

    Catalog(Sql db,Identity who,Input in) {this.db=db;this.who=who;this.in=in;}
    private static List<Row> markActive(List<Row> rows) {
        for(Row r:rows) {r.put("active","ACTIVE".equals(r.remove("status")));}
        return rows;
    }
    private List<Row> users(String page) throws SQLException {
        if(who.is("admin")) {
            if (page.equals("admin-users") || page.equals("admin-clubs")) {
                boolean accounts=page.equals("admin-users");
                String extra=accounts ?
                    ",u.version,EXISTS(SELECT 1 FROM registrations r WHERE r.student_id=u.id) AS hasHistory" : "";
                String scope=accounts ? " ORDER BY u.id DESC" : " WHERE u.role='STUDENT' ORDER BY u.id";
                List<Row> students=markActive(db.list("""
                    SELECT u.id,u.username,u.real_name AS name,IFNULL(u.student_no,'') AS no,
                      LOWER(u.role) AS role,u.status,u.is_leader AS isLeader,
                      EXISTS(SELECT 1 FROM leader_applications a WHERE a.student_id=u.id AND a.status='PENDING') AS hasPending
                    """ + extra+" FROM users u"+scope));
                for (Row r:students) {
                    r.put("isLeader",r.yes("isLeader"));
                    r.put("hasPending",r.yes("hasPending"));
                    if(accounts) r.put("hasHistory",r.yes("hasHistory"));
                }
                return students;
            }
            if (page.equals("admin-applications")) {
                return markActive(db.list("""
                 SELECT u.id,u.real_name AS name,LOWER(u.role) AS role,u.status
                   FROM users u WHERE u.is_leader OR EXISTS(SELECT 1 FROM leader_applications a WHERE a.student_id=u.id)
                   ORDER BY u.id
                 """));
            }
        }
        return who.user()==null?List.of():List.of(who.user());
    }
    private List<Row> clubs(String page) throws SQLException {
        if(page.startsWith("admin") || page.equals("review")) {
            who.need("admin");
            return markActive(db.list("""
              SELECT id,name,category AS cat,description AS `desc`,contact,leader_id AS leaderId,status,version,
                (SELECT COUNT(*) FROM activities a WHERE a.club_id=c.id) AS activityCount
                FROM clubs c ORDER BY id
              """));
        }
        if (Gate.isLeaderPage(page)) {
            who.need("leader");
            return markActive(db.list("""
              SELECT id,name,category AS cat,description AS `desc`,contact,leader_id AS leaderId,status,version
                FROM clubs WHERE leader_id=? ORDER BY id
              """,who.id()));
        }
        if (page.equals("leader-apply")) {
            who.need("student");
            return markActive(db.list("SELECT id,name,status,IF(leader_id=?,leader_id,NULL) AS leaderId FROM clubs WHERE status='ACTIVE' OR leader_id=? ORDER BY id",
                who.id(),who.id()));
        }
        return markActive(db.list("""
            SELECT id,name,status FROM clubs c WHERE EXISTS
                (SELECT 1 FROM activities a WHERE a.club_id=c.id AND a.status='PUBLISHED')
            """));
    }
    private List<Row> applications(boolean admin) throws SQLException {
        who.need(admin?"admin":"student");
        List<Object> filters=new ArrayList<>();
        String tail=" WHERE 1=1";
        if(!admin) { tail+=" AND a.student_id=?"; filters.add(who.id()); }
        if(admin && in.req.getServletPath().equals("/admin/leader-applications")) {
            String q=in.text("q","查询内容",100,false);
            if(!q.isBlank()) {
                tail+=" AND (LOCATE(?,u.real_name)>0 OR LOCATE(?,u.student_no)>0 OR LOCATE(?,COALESCE(a.proposed_name,c.name))>0)";
                filters.add(q);filters.add(q);filters.add(q);
            }
            if(!in.get("status").isEmpty()) {tail+=" AND a.status=?"; filters.add(in.get("status"));}
        }
        List<Row> records=db.list("""
          SELECT a.id,a.student_id AS studentId,u.real_name AS studentName,u.student_no AS studentNo,
            a.club_id AS clubId,COALESCE(a.proposed_name,c.name) AS clubName,
            IF(a.proposed_name IS NULL,'transfer','create') AS kind,
            a.proposed_category AS category,a.proposed_description AS description,a.proposed_contact AS contact,
            a.reason,a.plan,a.status,a.created_at AS createdAt,
            a.withdrawn_at AS withdrawnAt,a.reviewed_at AS reviewedAt,IFNULL(m.real_name,'') AS reviewerName,a.comment
          """ + (admin?",a.prior_leader_id AS priorLeaderId,a.reviewer_id AS reviewerId ":" ") + """
          FROM leader_applications a JOIN users u ON a.student_id=u.id LEFT JOIN clubs c ON a.club_id=c.id
          LEFT JOIN users m ON a.reviewer_id=m.id
          """ + tail+" ORDER BY a.id DESC",filters.toArray());
        records.forEach(r->r.put("status",STAGES.get(r.str("status"))));
        return records;
    }
    private List<Row> roster(long id) throws SQLException {
        who.need("leader");
        List<Row> rows=db.list("""
          SELECT r.id,u.real_name AS name,u.student_no AS no,r.status,r.registered_at AS registeredAt,r.checked_in_at AS time
            FROM registrations r JOIN users u ON u.id=r.student_id
            JOIN activities a ON a.id=r.activity_id JOIN clubs c ON c.id=a.club_id
           WHERE a.id=? AND c.leader_id=? AND a.status IN ('PUBLISHED','CANCELLED')
           ORDER BY r.registered_at,r.id
          """,id,who.id());
        for(Row p:rows) p.put("state",REG.get(p.remove("status")));
        return rows;
    }
    private List<Row> events(String page,boolean api) throws SQLException {
        boolean leader=Gate.isLeaderPage(page);
        boolean admin=Set.of("admin","admin-activities","admin-stats","review").contains(page);
        boolean mine=page.equals("my-registration");
        boolean single=Set.of("detail","review","participants","club-activity","activity-form","login","register").contains(page);
        List<Object> args=new ArrayList<>();
        var where=new StringBuilder(" WHERE 1=1");
        if(leader) {
            who.need("leader");
            where.append(" AND c.leader_id=? AND c.id=?");args.add(who.id());args.add(who.clubId());
        } else if(admin) {
            who.need("admin");
        } else if(mine) {
            who.need("student");
            where.append(" AND a.status IN ('PUBLISHED','CANCELLED') AND mine.id IS NOT NULL");
        } else where.append(" AND a.status='PUBLISHED'");
        if(single) {
            String key=page.equals("login")||page.equals("register")?"event":page.equals("participants") && api?"activityId":"id";
            long id=in.optionalId(key);
            if(id==0 && page.equals("detail") && !api) id=1;
            if(id==0 && api) throw Problem.bad(key,"请指定活动。");
            if(id==0) return List.of();
            where.append(" AND a.id=?");args.add(id);
        }
        if(page.equals("participants")) where.append(" AND a.status IN ('PUBLISHED','CANCELLED')");
        if(api) {
            String q=in.text("q","搜索词",150,false);
            if(q.isEmpty()) q=in.text("keyword","搜索词",150,false);
            if(!q.isEmpty()) {where.append(" AND (LOCATE(?,a.title)>0 OR LOCATE(?,c.name)>0)");args.add(q);args.add(q);}
            if(!in.get("cat").isEmpty()) {where.append(" AND a.category=?");args.add(in.get("cat"));}
            if(!in.get("date").isEmpty()) {where.append(" AND DATE(a.start_time)=?");args.add(in.get("date"));}
            if((admin||leader)&& !in.get("status").isEmpty()) {where.append(" AND a.status=?");args.add(in.get("status"));}
            if(admin && in.optionalId("clubId")>0) {where.append(" AND c.id=?");args.add(in.id("clubId"));}
            if("1".equals(in.get("available"))) where.append(" AND c.status='ACTIVE' AND a.status='PUBLISHED' AND a.signup_start<=NOW() AND NOW()<a.signup_deadline AND COALESCE(n.reg,0)<a.capacity");
        }
        boolean personal=who.is("student") && !leader;
        String mineCols=personal?",mine.id AS myId,mine.status AS myStatus,mine.checked_in_at AS myTime,mine.registered_at AS myRegistered ":" ";
        String mineJoin=personal?" LEFT JOIN registrations mine ON mine.activity_id=a.id AND mine.student_id=? ":" ";
        if (personal) args.add(0,who.id());
        String extra=leader||admin?",a.revision,a.version,a.edited,IFNULL(n.present,0) AS present,IFNULL(n.all_count,0) AS historyCount ":" ";
        String order=leader||admin?" ORDER BY a.id DESC":" ORDER BY a.start_time,a.id";
        List<Row> events=db.list("""
          SELECT a.id,a.club_id AS clubId,c.name AS club,a.title,a.category AS cat,a.location AS place,
                 a.description AS `desc`,a.start_time AS start,a.end_time AS end,a.signup_start AS open,a.signup_deadline AS deadline,
                 a.capacity AS cap,a.cover_index AS pic,a.status,IFNULL(n.reg,0) AS registered
          """+extra+mineCols+"""
            FROM activities a JOIN clubs c ON a.club_id=c.id
            LEFT JOIN (SELECT activity_id,COUNT(*) AS all_count,SUM(status IN ('REGISTERED','PRESENT')) AS reg,
                        SUM(status='PRESENT') AS present FROM registrations GROUP BY activity_id) n ON n.activity_id=a.id
          """+mineJoin+where+order,args.toArray());
        if(single && api && events.isEmpty()) throw Problem.missing("活动");
        for(Row e:events) {
            e.put("status",STAGES.get(e.str("status")));
            if(personal) {
                Object id=e.remove("myId"),s=e.remove("myStatus"),t=e.remove("myTime"),at=e.remove("myRegistered");
                if(id!=null) e.put("mine",row("id",id,"state",REG.get(s),"time",t,"registeredAt",at));
            }
            if(admin || leader) {
                e.put("edited",e.yes("edited"));
                if (single && !page.equals("participants")) detail(e);
                if (page.equals("participants")) e.put("people",roster(e.num("id")));
            }
        }
        return events;
    }
    private void detail(Row event) throws SQLException {
        long id=event.num("id");
        var reviews=db.list("""
            SELECT r.revision,r.result,r.comment,r.reviewed_at AS time,u.real_name AS name FROM activity_reviews r
              JOIN users u ON u.id=r.reviewer_id WHERE r.activity_id=? ORDER BY r.revision
            """,id);
        reviews.forEach(r->r.put("result",STAGES.get(r.str("result"))));
        event.put("reviews",reviews);
        event.put("comment",reviews.isEmpty()?"":reviews.get(reviews.size()-1).str("comment"));
        event.put("summary",db.one("""
            SELECT s.summary AS body,s.submitted_at AS time,s.version,u.real_name AS name
              FROM activity_summaries s JOIN users u ON u.id=s.submitted_by WHERE s.activity_id=?
            """,id));
    }
    private Row totals(List<Row> events) {
        long registered=0,present=0,pending=0;
        for(Row e:events) {
            if ("待审核".equals(e.str("status"))) pending++;
            if ("已取消".equals(e.str("status"))) continue;
            registered+=e.num("registered");present+=e.num("present");
        }
        return row("total",events.size(),"pending",pending,"registered",registered,"present",present,
            "rate",registered==0?null:Math.round(1000.0*present/registered)/10.0);
    }
    Row page(String page,boolean api) throws SQLException {
        List<Row> events=switch(page) {
            case "index","detail","login","register","my-registration","club-activity","activity-form",
                 "participants","leader","admin","admin-activities","admin-stats","review" -> events(page,api);
            default -> List.of();
        };
        List<Row> forms=switch(page) {
            case "leader-apply" -> applications(false);
            case "admin-applications" -> applications(true);
            default -> List.of();
        };
        long pending=who.is("admin")?db.one("SELECT COUNT(*) AS n FROM leader_applications WHERE status='PENDING'").num("n"):0;
        Row m=row("now",Sql.stamp(),"currentId",who.id(),"sessionRole",who.role(),"selectedClubId",who.clubId(),
                "user",who.user(),"users",users(page),"clubs",clubs(page),"events",events,
                "leadershipApplications",forms,"pendingApplications",pending);
        if(page.equals("admin-stats")) {
            m.put("totals",totals(events));
            m.put("perClub",events.stream().collect(Collectors.groupingBy(e->e.num("clubId"),
                Collectors.collectingAndThen(Collectors.toList(),this::totals))));
        }
        return m;
    }
}
