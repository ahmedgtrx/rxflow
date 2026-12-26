-- Temporary production rollback journal. Apply ONLY to the private target
-- after final snapshot import, BEFORE accepting any live D1 mutations.
-- Source-projection rows only; sessions/OAuth state and internal merge/seed
-- marker fields are intentionally excluded. No browser API exposes this table.
-- Journal events are transaction-coupled via SQLite triggers; do not purge
-- until rollback window closed and reconciliation explicitly approved.
CREATE TABLE migration_journal (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  entity TEXT NOT NULL,
  operation TEXT NOT NULL CHECK (operation IN ('insert','update','delete')),
  old_key TEXT CHECK(old_key IS NULL OR json_valid(old_key)),
  new_key TEXT CHECK(new_key IS NULL OR json_valid(new_key)),
  before_json TEXT CHECK(before_json IS NULL OR json_valid(before_json)),
  after_json TEXT CHECK(after_json IS NULL OR json_valid(after_json)),
  recorded_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%f000Z','now'))
) STRICT;
CREATE INDEX migration_journal_entity_idx ON migration_journal(entity,seq);

CREATE TRIGGER migration_journal_users_insert AFTER INSERT ON users
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('users','insert',NULL,json_array(NEW.id),NULL,json_object('id',NEW.id,'google_sub',NEW.google_sub,'email',NEW.email,'full_name',NEW.full_name,'avatar_url',NEW.avatar_url,'created_at',NEW.created_at));
END;

CREATE TRIGGER migration_journal_users_update AFTER UPDATE ON users
WHEN json_object('id',OLD.id,'google_sub',OLD.google_sub,'email',OLD.email,'full_name',OLD.full_name,'avatar_url',OLD.avatar_url,'created_at',OLD.created_at) IS NOT json_object('id',NEW.id,'google_sub',NEW.google_sub,'email',NEW.email,'full_name',NEW.full_name,'avatar_url',NEW.avatar_url,'created_at',NEW.created_at)
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('users','update',json_array(OLD.id),json_array(NEW.id),json_object('id',OLD.id,'google_sub',OLD.google_sub,'email',OLD.email,'full_name',OLD.full_name,'avatar_url',OLD.avatar_url,'created_at',OLD.created_at),json_object('id',NEW.id,'google_sub',NEW.google_sub,'email',NEW.email,'full_name',NEW.full_name,'avatar_url',NEW.avatar_url,'created_at',NEW.created_at));
END;

CREATE TRIGGER migration_journal_users_delete AFTER DELETE ON users
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('users','delete',json_array(OLD.id),NULL,json_object('id',OLD.id,'google_sub',OLD.google_sub,'email',OLD.email,'full_name',OLD.full_name,'avatar_url',OLD.avatar_url,'created_at',OLD.created_at),NULL);
END;

CREATE TRIGGER migration_journal_profiles_insert AFTER INSERT ON profiles
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('profiles','insert',NULL,json_array(NEW.id),NULL,json_object('id',NEW.id,'full_name',NEW.full_name,'avatar_url',NEW.avatar_url,'semester',NEW.semester,'migrated_at',NEW.migrated_at,'created_at',NEW.created_at,'updated_at',NEW.updated_at));
END;

CREATE TRIGGER migration_journal_profiles_update AFTER UPDATE ON profiles
WHEN json_object('id',OLD.id,'full_name',OLD.full_name,'avatar_url',OLD.avatar_url,'semester',OLD.semester,'migrated_at',OLD.migrated_at,'created_at',OLD.created_at,'updated_at',OLD.updated_at) IS NOT json_object('id',NEW.id,'full_name',NEW.full_name,'avatar_url',NEW.avatar_url,'semester',NEW.semester,'migrated_at',NEW.migrated_at,'created_at',NEW.created_at,'updated_at',NEW.updated_at)
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('profiles','update',json_array(OLD.id),json_array(NEW.id),json_object('id',OLD.id,'full_name',OLD.full_name,'avatar_url',OLD.avatar_url,'semester',OLD.semester,'migrated_at',OLD.migrated_at,'created_at',OLD.created_at,'updated_at',OLD.updated_at),json_object('id',NEW.id,'full_name',NEW.full_name,'avatar_url',NEW.avatar_url,'semester',NEW.semester,'migrated_at',NEW.migrated_at,'created_at',NEW.created_at,'updated_at',NEW.updated_at));
END;

CREATE TRIGGER migration_journal_profiles_delete AFTER DELETE ON profiles
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('profiles','delete',json_array(OLD.id),NULL,json_object('id',OLD.id,'full_name',OLD.full_name,'avatar_url',OLD.avatar_url,'semester',OLD.semester,'migrated_at',OLD.migrated_at,'created_at',OLD.created_at,'updated_at',OLD.updated_at),NULL);
END;

CREATE TRIGGER migration_journal_site_admins_insert AFTER INSERT ON site_admins
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('site_admins','insert',NULL,json_array(NEW.user_id),NULL,json_object('user_id',NEW.user_id,'added_by',NEW.added_by,'created_at',NEW.created_at,'semesters',NEW.semesters));
END;

CREATE TRIGGER migration_journal_site_admins_update AFTER UPDATE ON site_admins
WHEN json_object('user_id',OLD.user_id,'added_by',OLD.added_by,'created_at',OLD.created_at,'semesters',OLD.semesters) IS NOT json_object('user_id',NEW.user_id,'added_by',NEW.added_by,'created_at',NEW.created_at,'semesters',NEW.semesters)
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('site_admins','update',json_array(OLD.user_id),json_array(NEW.user_id),json_object('user_id',OLD.user_id,'added_by',OLD.added_by,'created_at',OLD.created_at,'semesters',OLD.semesters),json_object('user_id',NEW.user_id,'added_by',NEW.added_by,'created_at',NEW.created_at,'semesters',NEW.semesters));
END;

CREATE TRIGGER migration_journal_site_admins_delete AFTER DELETE ON site_admins
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('site_admins','delete',json_array(OLD.user_id),NULL,json_object('user_id',OLD.user_id,'added_by',OLD.added_by,'created_at',OLD.created_at,'semesters',OLD.semesters),NULL);
END;

CREATE TRIGGER migration_journal_lecture_progress_insert AFTER INSERT ON lecture_progress
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('lecture_progress','insert',NULL,json_array(NEW.user_id,NEW.lecture_id),NULL,json_object('user_id',NEW.user_id,'lecture_id',NEW.lecture_id,'semester',NEW.semester,'completed_at',NEW.completed_at));
END;

CREATE TRIGGER migration_journal_lecture_progress_update AFTER UPDATE ON lecture_progress
WHEN json_object('user_id',OLD.user_id,'lecture_id',OLD.lecture_id,'semester',OLD.semester,'completed_at',OLD.completed_at) IS NOT json_object('user_id',NEW.user_id,'lecture_id',NEW.lecture_id,'semester',NEW.semester,'completed_at',NEW.completed_at)
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('lecture_progress','update',json_array(OLD.user_id,OLD.lecture_id),json_array(NEW.user_id,NEW.lecture_id),json_object('user_id',OLD.user_id,'lecture_id',OLD.lecture_id,'semester',OLD.semester,'completed_at',OLD.completed_at),json_object('user_id',NEW.user_id,'lecture_id',NEW.lecture_id,'semester',NEW.semester,'completed_at',NEW.completed_at));
END;

CREATE TRIGGER migration_journal_lecture_progress_delete AFTER DELETE ON lecture_progress
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('lecture_progress','delete',json_array(OLD.user_id,OLD.lecture_id),NULL,json_object('user_id',OLD.user_id,'lecture_id',OLD.lecture_id,'semester',OLD.semester,'completed_at',OLD.completed_at),NULL);
END;

CREATE TRIGGER migration_journal_assignment_progress_insert AFTER INSERT ON assignment_progress
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('assignment_progress','insert',NULL,json_array(NEW.user_id,NEW.assignment_id),NULL,json_object('user_id',NEW.user_id,'assignment_id',NEW.assignment_id,'semester',NEW.semester,'completed_at',NEW.completed_at));
END;

CREATE TRIGGER migration_journal_assignment_progress_update AFTER UPDATE ON assignment_progress
WHEN json_object('user_id',OLD.user_id,'assignment_id',OLD.assignment_id,'semester',OLD.semester,'completed_at',OLD.completed_at) IS NOT json_object('user_id',NEW.user_id,'assignment_id',NEW.assignment_id,'semester',NEW.semester,'completed_at',NEW.completed_at)
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('assignment_progress','update',json_array(OLD.user_id,OLD.assignment_id),json_array(NEW.user_id,NEW.assignment_id),json_object('user_id',OLD.user_id,'assignment_id',OLD.assignment_id,'semester',OLD.semester,'completed_at',OLD.completed_at),json_object('user_id',NEW.user_id,'assignment_id',NEW.assignment_id,'semester',NEW.semester,'completed_at',NEW.completed_at));
END;

CREATE TRIGGER migration_journal_assignment_progress_delete AFTER DELETE ON assignment_progress
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('assignment_progress','delete',json_array(OLD.user_id,OLD.assignment_id),NULL,json_object('user_id',OLD.user_id,'assignment_id',OLD.assignment_id,'semester',OLD.semester,'completed_at',OLD.completed_at),NULL);
END;

CREATE TRIGGER migration_journal_news_progress_insert AFTER INSERT ON news_progress
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('news_progress','insert',NULL,json_array(NEW.user_id,NEW.news_id),NULL,json_object('user_id',NEW.user_id,'news_id',NEW.news_id,'semester',NEW.semester,'completed_at',NEW.completed_at));
END;

CREATE TRIGGER migration_journal_news_progress_update AFTER UPDATE ON news_progress
WHEN json_object('user_id',OLD.user_id,'news_id',OLD.news_id,'semester',OLD.semester,'completed_at',OLD.completed_at) IS NOT json_object('user_id',NEW.user_id,'news_id',NEW.news_id,'semester',NEW.semester,'completed_at',NEW.completed_at)
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('news_progress','update',json_array(OLD.user_id,OLD.news_id),json_array(NEW.user_id,NEW.news_id),json_object('user_id',OLD.user_id,'news_id',OLD.news_id,'semester',OLD.semester,'completed_at',OLD.completed_at),json_object('user_id',NEW.user_id,'news_id',NEW.news_id,'semester',NEW.semester,'completed_at',NEW.completed_at));
END;

CREATE TRIGGER migration_journal_news_progress_delete AFTER DELETE ON news_progress
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('news_progress','delete',json_array(OLD.user_id,OLD.news_id),NULL,json_object('user_id',OLD.user_id,'news_id',OLD.news_id,'semester',OLD.semester,'completed_at',OLD.completed_at),NULL);
END;

CREATE TRIGGER migration_journal_topic_progress_insert AFTER INSERT ON topic_progress
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('topic_progress','insert',NULL,json_array(NEW.user_id,NEW.topic_id),NULL,json_object('user_id',NEW.user_id,'topic_id',NEW.topic_id,'semester',NEW.semester,'completed_at',NEW.completed_at));
END;

CREATE TRIGGER migration_journal_topic_progress_update AFTER UPDATE ON topic_progress
WHEN json_object('user_id',OLD.user_id,'topic_id',OLD.topic_id,'semester',OLD.semester,'completed_at',OLD.completed_at) IS NOT json_object('user_id',NEW.user_id,'topic_id',NEW.topic_id,'semester',NEW.semester,'completed_at',NEW.completed_at)
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('topic_progress','update',json_array(OLD.user_id,OLD.topic_id),json_array(NEW.user_id,NEW.topic_id),json_object('user_id',OLD.user_id,'topic_id',OLD.topic_id,'semester',OLD.semester,'completed_at',OLD.completed_at),json_object('user_id',NEW.user_id,'topic_id',NEW.topic_id,'semester',NEW.semester,'completed_at',NEW.completed_at));
END;

CREATE TRIGGER migration_journal_topic_progress_delete AFTER DELETE ON topic_progress
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('topic_progress','delete',json_array(OLD.user_id,OLD.topic_id),NULL,json_object('user_id',OLD.user_id,'topic_id',OLD.topic_id,'semester',OLD.semester,'completed_at',OLD.completed_at),NULL);
END;

CREATE TRIGGER migration_journal_news_topics_insert AFTER INSERT ON news_topics
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('news_topics','insert',NULL,json_array(NEW.id),NULL,json_object('id',NEW.id,'semester',NEW.semester,'kind',NEW.kind,'subject_id',NEW.subject_id,'lecture_id',NEW.lecture_id,'title',NEW.title,'note',NEW.note,'sheet_url',NEW.sheet_url,'sheet_label',NEW.sheet_label,'audio_url',NEW.audio_url,'telegram_url',NEW.telegram_url,'position',NEW.position,'hidden',NEW.hidden,'updated_at',NEW.updated_at,'updated_by',NEW.updated_by,'exam_scope',NEW.exam_scope,'branch',NEW.branch,'telegram_sheet_url',NEW.telegram_sheet_url,'status',NEW.status,'lecture_date',NEW.lecture_date,'links',NEW.links));
END;

CREATE TRIGGER migration_journal_news_topics_update AFTER UPDATE ON news_topics
WHEN json_object('id',OLD.id,'semester',OLD.semester,'kind',OLD.kind,'subject_id',OLD.subject_id,'lecture_id',OLD.lecture_id,'title',OLD.title,'note',OLD.note,'sheet_url',OLD.sheet_url,'sheet_label',OLD.sheet_label,'audio_url',OLD.audio_url,'telegram_url',OLD.telegram_url,'position',OLD.position,'hidden',OLD.hidden,'updated_at',OLD.updated_at,'updated_by',OLD.updated_by,'exam_scope',OLD.exam_scope,'branch',OLD.branch,'telegram_sheet_url',OLD.telegram_sheet_url,'status',OLD.status,'lecture_date',OLD.lecture_date,'links',OLD.links) IS NOT json_object('id',NEW.id,'semester',NEW.semester,'kind',NEW.kind,'subject_id',NEW.subject_id,'lecture_id',NEW.lecture_id,'title',NEW.title,'note',NEW.note,'sheet_url',NEW.sheet_url,'sheet_label',NEW.sheet_label,'audio_url',NEW.audio_url,'telegram_url',NEW.telegram_url,'position',NEW.position,'hidden',NEW.hidden,'updated_at',NEW.updated_at,'updated_by',NEW.updated_by,'exam_scope',NEW.exam_scope,'branch',NEW.branch,'telegram_sheet_url',NEW.telegram_sheet_url,'status',NEW.status,'lecture_date',NEW.lecture_date,'links',NEW.links)
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('news_topics','update',json_array(OLD.id),json_array(NEW.id),json_object('id',OLD.id,'semester',OLD.semester,'kind',OLD.kind,'subject_id',OLD.subject_id,'lecture_id',OLD.lecture_id,'title',OLD.title,'note',OLD.note,'sheet_url',OLD.sheet_url,'sheet_label',OLD.sheet_label,'audio_url',OLD.audio_url,'telegram_url',OLD.telegram_url,'position',OLD.position,'hidden',OLD.hidden,'updated_at',OLD.updated_at,'updated_by',OLD.updated_by,'exam_scope',OLD.exam_scope,'branch',OLD.branch,'telegram_sheet_url',OLD.telegram_sheet_url,'status',OLD.status,'lecture_date',OLD.lecture_date,'links',OLD.links),json_object('id',NEW.id,'semester',NEW.semester,'kind',NEW.kind,'subject_id',NEW.subject_id,'lecture_id',NEW.lecture_id,'title',NEW.title,'note',NEW.note,'sheet_url',NEW.sheet_url,'sheet_label',NEW.sheet_label,'audio_url',NEW.audio_url,'telegram_url',NEW.telegram_url,'position',NEW.position,'hidden',NEW.hidden,'updated_at',NEW.updated_at,'updated_by',NEW.updated_by,'exam_scope',NEW.exam_scope,'branch',NEW.branch,'telegram_sheet_url',NEW.telegram_sheet_url,'status',NEW.status,'lecture_date',NEW.lecture_date,'links',NEW.links));
END;

CREATE TRIGGER migration_journal_news_topics_delete AFTER DELETE ON news_topics
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('news_topics','delete',json_array(OLD.id),NULL,json_object('id',OLD.id,'semester',OLD.semester,'kind',OLD.kind,'subject_id',OLD.subject_id,'lecture_id',OLD.lecture_id,'title',OLD.title,'note',OLD.note,'sheet_url',OLD.sheet_url,'sheet_label',OLD.sheet_label,'audio_url',OLD.audio_url,'telegram_url',OLD.telegram_url,'position',OLD.position,'hidden',OLD.hidden,'updated_at',OLD.updated_at,'updated_by',OLD.updated_by,'exam_scope',OLD.exam_scope,'branch',OLD.branch,'telegram_sheet_url',OLD.telegram_sheet_url,'status',OLD.status,'lecture_date',OLD.lecture_date,'links',OLD.links),NULL);
END;

CREATE TRIGGER migration_journal_news_items_insert AFTER INSERT ON news_items
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('news_items','insert',NULL,json_array(NEW.id),NULL,json_object('id',NEW.id,'semester',NEW.semester,'title',NEW.title,'body',NEW.body,'link_url',NEW.link_url,'link_label',NEW.link_label,'position',NEW.position,'hidden',NEW.hidden,'updated_at',NEW.updated_at,'updated_by',NEW.updated_by,'subject_ids',NEW.subject_ids));
END;

CREATE TRIGGER migration_journal_news_items_update AFTER UPDATE ON news_items
WHEN json_object('id',OLD.id,'semester',OLD.semester,'title',OLD.title,'body',OLD.body,'link_url',OLD.link_url,'link_label',OLD.link_label,'position',OLD.position,'hidden',OLD.hidden,'updated_at',OLD.updated_at,'updated_by',OLD.updated_by,'subject_ids',OLD.subject_ids) IS NOT json_object('id',NEW.id,'semester',NEW.semester,'title',NEW.title,'body',NEW.body,'link_url',NEW.link_url,'link_label',NEW.link_label,'position',NEW.position,'hidden',NEW.hidden,'updated_at',NEW.updated_at,'updated_by',NEW.updated_by,'subject_ids',NEW.subject_ids)
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('news_items','update',json_array(OLD.id),json_array(NEW.id),json_object('id',OLD.id,'semester',OLD.semester,'title',OLD.title,'body',OLD.body,'link_url',OLD.link_url,'link_label',OLD.link_label,'position',OLD.position,'hidden',OLD.hidden,'updated_at',OLD.updated_at,'updated_by',OLD.updated_by,'subject_ids',OLD.subject_ids),json_object('id',NEW.id,'semester',NEW.semester,'title',NEW.title,'body',NEW.body,'link_url',NEW.link_url,'link_label',NEW.link_label,'position',NEW.position,'hidden',NEW.hidden,'updated_at',NEW.updated_at,'updated_by',NEW.updated_by,'subject_ids',NEW.subject_ids));
END;

CREATE TRIGGER migration_journal_news_items_delete AFTER DELETE ON news_items
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('news_items','delete',json_array(OLD.id),NULL,json_object('id',OLD.id,'semester',OLD.semester,'title',OLD.title,'body',OLD.body,'link_url',OLD.link_url,'link_label',OLD.link_label,'position',OLD.position,'hidden',OLD.hidden,'updated_at',OLD.updated_at,'updated_by',OLD.updated_by,'subject_ids',OLD.subject_ids),NULL);
END;

CREATE TRIGGER migration_journal_news_imports_insert AFTER INSERT ON news_imports
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('news_imports','insert',NULL,json_array(NEW.semester),NULL,json_object('semester',NEW.semester,'imported_at',NEW.imported_at));
END;

CREATE TRIGGER migration_journal_news_imports_update AFTER UPDATE ON news_imports
WHEN json_object('semester',OLD.semester,'imported_at',OLD.imported_at) IS NOT json_object('semester',NEW.semester,'imported_at',NEW.imported_at)
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('news_imports','update',json_array(OLD.semester),json_array(NEW.semester),json_object('semester',OLD.semester,'imported_at',OLD.imported_at),json_object('semester',NEW.semester,'imported_at',NEW.imported_at));
END;

CREATE TRIGGER migration_journal_news_imports_delete AFTER DELETE ON news_imports
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('news_imports','delete',json_array(OLD.semester),NULL,json_object('semester',OLD.semester,'imported_at',OLD.imported_at),NULL);
END;

CREATE TRIGGER migration_journal_assignments_insert AFTER INSERT ON assignments
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('assignments','insert',NULL,json_array(NEW.id),NULL,json_object('id',NEW.id,'semester',NEW.semester,'title',NEW.title,'due_date',NEW.due_date,'subject_id',NEW.subject_id,'description',NEW.description,'link_url',NEW.link_url,'hidden',NEW.hidden));
END;

CREATE TRIGGER migration_journal_assignments_update AFTER UPDATE ON assignments
WHEN json_object('id',OLD.id,'semester',OLD.semester,'title',OLD.title,'due_date',OLD.due_date,'subject_id',OLD.subject_id,'description',OLD.description,'link_url',OLD.link_url,'hidden',OLD.hidden) IS NOT json_object('id',NEW.id,'semester',NEW.semester,'title',NEW.title,'due_date',NEW.due_date,'subject_id',NEW.subject_id,'description',NEW.description,'link_url',NEW.link_url,'hidden',NEW.hidden)
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('assignments','update',json_array(OLD.id),json_array(NEW.id),json_object('id',OLD.id,'semester',OLD.semester,'title',OLD.title,'due_date',OLD.due_date,'subject_id',OLD.subject_id,'description',OLD.description,'link_url',OLD.link_url,'hidden',OLD.hidden),json_object('id',NEW.id,'semester',NEW.semester,'title',NEW.title,'due_date',NEW.due_date,'subject_id',NEW.subject_id,'description',NEW.description,'link_url',NEW.link_url,'hidden',NEW.hidden));
END;

CREATE TRIGGER migration_journal_assignments_delete AFTER DELETE ON assignments
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('assignments','delete',json_array(OLD.id),NULL,json_object('id',OLD.id,'semester',OLD.semester,'title',OLD.title,'due_date',OLD.due_date,'subject_id',OLD.subject_id,'description',OLD.description,'link_url',OLD.link_url,'hidden',OLD.hidden),NULL);
END;

CREATE TRIGGER migration_journal_exam_schedule_insert AFTER INSERT ON exam_schedule
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('exam_schedule','insert',NULL,json_array(NEW.id),NULL,json_object('id',NEW.id,'semester',NEW.semester,'subject_id',NEW.subject_id,'exam_type',NEW.exam_type,'exam_date',NEW.exam_date));
END;

CREATE TRIGGER migration_journal_exam_schedule_update AFTER UPDATE ON exam_schedule
WHEN json_object('id',OLD.id,'semester',OLD.semester,'subject_id',OLD.subject_id,'exam_type',OLD.exam_type,'exam_date',OLD.exam_date) IS NOT json_object('id',NEW.id,'semester',NEW.semester,'subject_id',NEW.subject_id,'exam_type',NEW.exam_type,'exam_date',NEW.exam_date)
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('exam_schedule','update',json_array(OLD.id),json_array(NEW.id),json_object('id',OLD.id,'semester',OLD.semester,'subject_id',OLD.subject_id,'exam_type',OLD.exam_type,'exam_date',OLD.exam_date),json_object('id',NEW.id,'semester',NEW.semester,'subject_id',NEW.subject_id,'exam_type',NEW.exam_type,'exam_date',NEW.exam_date));
END;

CREATE TRIGGER migration_journal_exam_schedule_delete AFTER DELETE ON exam_schedule
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('exam_schedule','delete',json_array(OLD.id),NULL,json_object('id',OLD.id,'semester',OLD.semester,'subject_id',OLD.subject_id,'exam_type',OLD.exam_type,'exam_date',OLD.exam_date),NULL);
END;

CREATE TRIGGER migration_journal_mcq_answers_insert AFTER INSERT ON mcq_answers
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('mcq_answers','insert',NULL,json_array(NEW.user_id,NEW.question_key),NULL,json_object('user_id',NEW.user_id,'question_key',NEW.question_key,'semester',NEW.semester,'set_key',NEW.set_key,'set_name',NEW.set_name,'last_correct',NEW.last_correct,'wrong_count',NEW.wrong_count,'first_wrong_at',NEW.first_wrong_at,'last_answered_at',NEW.last_answered_at,'mastered_at',NEW.mastered_at));
END;

CREATE TRIGGER migration_journal_mcq_answers_update AFTER UPDATE ON mcq_answers
WHEN json_object('user_id',OLD.user_id,'question_key',OLD.question_key,'semester',OLD.semester,'set_key',OLD.set_key,'set_name',OLD.set_name,'last_correct',OLD.last_correct,'wrong_count',OLD.wrong_count,'first_wrong_at',OLD.first_wrong_at,'last_answered_at',OLD.last_answered_at,'mastered_at',OLD.mastered_at) IS NOT json_object('user_id',NEW.user_id,'question_key',NEW.question_key,'semester',NEW.semester,'set_key',NEW.set_key,'set_name',NEW.set_name,'last_correct',NEW.last_correct,'wrong_count',NEW.wrong_count,'first_wrong_at',NEW.first_wrong_at,'last_answered_at',NEW.last_answered_at,'mastered_at',NEW.mastered_at)
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('mcq_answers','update',json_array(OLD.user_id,OLD.question_key),json_array(NEW.user_id,NEW.question_key),json_object('user_id',OLD.user_id,'question_key',OLD.question_key,'semester',OLD.semester,'set_key',OLD.set_key,'set_name',OLD.set_name,'last_correct',OLD.last_correct,'wrong_count',OLD.wrong_count,'first_wrong_at',OLD.first_wrong_at,'last_answered_at',OLD.last_answered_at,'mastered_at',OLD.mastered_at),json_object('user_id',NEW.user_id,'question_key',NEW.question_key,'semester',NEW.semester,'set_key',NEW.set_key,'set_name',NEW.set_name,'last_correct',NEW.last_correct,'wrong_count',NEW.wrong_count,'first_wrong_at',NEW.first_wrong_at,'last_answered_at',NEW.last_answered_at,'mastered_at',NEW.mastered_at));
END;

CREATE TRIGGER migration_journal_mcq_answers_delete AFTER DELETE ON mcq_answers
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('mcq_answers','delete',json_array(OLD.user_id,OLD.question_key),NULL,json_object('user_id',OLD.user_id,'question_key',OLD.question_key,'semester',OLD.semester,'set_key',OLD.set_key,'set_name',OLD.set_name,'last_correct',OLD.last_correct,'wrong_count',OLD.wrong_count,'first_wrong_at',OLD.first_wrong_at,'last_answered_at',OLD.last_answered_at,'mastered_at',OLD.mastered_at),NULL);
END;

CREATE TRIGGER migration_journal_mcq_miss_receipts_insert AFTER INSERT ON mcq_miss_receipts
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('mcq_miss_receipts','insert',NULL,json_array(NEW.user_id,NEW.miss_id),NULL,json_object('user_id',NEW.user_id,'miss_id',NEW.miss_id));
END;

CREATE TRIGGER migration_journal_mcq_miss_receipts_update AFTER UPDATE ON mcq_miss_receipts
WHEN json_object('user_id',OLD.user_id,'miss_id',OLD.miss_id) IS NOT json_object('user_id',NEW.user_id,'miss_id',NEW.miss_id)
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('mcq_miss_receipts','update',json_array(OLD.user_id,OLD.miss_id),json_array(NEW.user_id,NEW.miss_id),json_object('user_id',OLD.user_id,'miss_id',OLD.miss_id),json_object('user_id',NEW.user_id,'miss_id',NEW.miss_id));
END;

CREATE TRIGGER migration_journal_mcq_miss_receipts_delete AFTER DELETE ON mcq_miss_receipts
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('mcq_miss_receipts','delete',json_array(OLD.user_id,OLD.miss_id),NULL,json_object('user_id',OLD.user_id,'miss_id',OLD.miss_id),NULL);
END;

CREATE TRIGGER migration_journal_news_edits_insert AFTER INSERT ON news_edits
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('news_edits','insert',NULL,json_array(NEW.entity,NEW.entry_id,NEW.edited_at,NEW.editor),NULL,json_object('entity',NEW.entity,'entry_id',NEW.entry_id,'edited_at',NEW.edited_at,'editor',NEW.editor));
END;

CREATE TRIGGER migration_journal_news_edits_update AFTER UPDATE ON news_edits
WHEN json_object('entity',OLD.entity,'entry_id',OLD.entry_id,'edited_at',OLD.edited_at,'editor',OLD.editor) IS NOT json_object('entity',NEW.entity,'entry_id',NEW.entry_id,'edited_at',NEW.edited_at,'editor',NEW.editor)
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('news_edits','update',json_array(OLD.entity,OLD.entry_id,OLD.edited_at,OLD.editor),json_array(NEW.entity,NEW.entry_id,NEW.edited_at,NEW.editor),json_object('entity',OLD.entity,'entry_id',OLD.entry_id,'edited_at',OLD.edited_at,'editor',OLD.editor),json_object('entity',NEW.entity,'entry_id',NEW.entry_id,'edited_at',NEW.edited_at,'editor',NEW.editor));
END;

CREATE TRIGGER migration_journal_news_edits_delete AFTER DELETE ON news_edits
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('news_edits','delete',json_array(OLD.entity,OLD.entry_id,OLD.edited_at,OLD.editor),NULL,json_object('entity',OLD.entity,'entry_id',OLD.entry_id,'edited_at',OLD.edited_at,'editor',OLD.editor),NULL);
END;

CREATE TRIGGER migration_journal_push_config_insert AFTER INSERT ON push_config
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('push_config','insert',NULL,json_array(NEW.singleton),NULL,json_object('singleton',NEW.singleton,'public_key',NEW.public_key));
END;

CREATE TRIGGER migration_journal_push_config_update AFTER UPDATE ON push_config
WHEN json_object('singleton',OLD.singleton,'public_key',OLD.public_key) IS NOT json_object('singleton',NEW.singleton,'public_key',NEW.public_key)
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('push_config','update',json_array(OLD.singleton),json_array(NEW.singleton),json_object('singleton',OLD.singleton,'public_key',OLD.public_key),json_object('singleton',NEW.singleton,'public_key',NEW.public_key));
END;

CREATE TRIGGER migration_journal_push_config_delete AFTER DELETE ON push_config
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('push_config','delete',json_array(OLD.singleton),NULL,json_object('singleton',OLD.singleton,'public_key',OLD.public_key),NULL);
END;

CREATE TRIGGER migration_journal_push_devices_insert AFTER INSERT ON push_devices
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('push_devices','insert',NULL,json_array(NEW.id),NULL,json_object('id',NEW.id,'owner_id',NEW.owner_id,'endpoint',NEW.endpoint,'keys',NEW.keys,'prefs',NEW.prefs,'registered',NEW.registered));
END;

CREATE TRIGGER migration_journal_push_devices_update AFTER UPDATE ON push_devices
WHEN json_object('id',OLD.id,'owner_id',OLD.owner_id,'endpoint',OLD.endpoint,'keys',OLD.keys,'prefs',OLD.prefs,'registered',OLD.registered) IS NOT json_object('id',NEW.id,'owner_id',NEW.owner_id,'endpoint',NEW.endpoint,'keys',NEW.keys,'prefs',NEW.prefs,'registered',NEW.registered)
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('push_devices','update',json_array(OLD.id),json_array(NEW.id),json_object('id',OLD.id,'owner_id',OLD.owner_id,'endpoint',OLD.endpoint,'keys',OLD.keys,'prefs',OLD.prefs,'registered',OLD.registered),json_object('id',NEW.id,'owner_id',NEW.owner_id,'endpoint',NEW.endpoint,'keys',NEW.keys,'prefs',NEW.prefs,'registered',NEW.registered));
END;

CREATE TRIGGER migration_journal_push_devices_delete AFTER DELETE ON push_devices
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('push_devices','delete',json_array(OLD.id),NULL,json_object('id',OLD.id,'owner_id',OLD.owner_id,'endpoint',OLD.endpoint,'keys',OLD.keys,'prefs',OLD.prefs,'registered',OLD.registered),NULL);
END;

CREATE TRIGGER migration_journal_push_batches_insert AFTER INSERT ON push_batches
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('push_batches','insert',NULL,json_array(NEW.id),NULL,json_object('id',NEW.id,'semester',NEW.semester,'category',NEW.category,'subject',NEW.subject,'created',NEW.created,'ready',NEW.ready,'expanded',NEW.expanded));
END;

CREATE TRIGGER migration_journal_push_batches_update AFTER UPDATE ON push_batches
WHEN json_object('id',OLD.id,'semester',OLD.semester,'category',OLD.category,'subject',OLD.subject,'created',OLD.created,'ready',OLD.ready,'expanded',OLD.expanded) IS NOT json_object('id',NEW.id,'semester',NEW.semester,'category',NEW.category,'subject',NEW.subject,'created',NEW.created,'ready',NEW.ready,'expanded',NEW.expanded)
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('push_batches','update',json_array(OLD.id),json_array(NEW.id),json_object('id',OLD.id,'semester',OLD.semester,'category',OLD.category,'subject',OLD.subject,'created',OLD.created,'ready',OLD.ready,'expanded',OLD.expanded),json_object('id',NEW.id,'semester',NEW.semester,'category',NEW.category,'subject',NEW.subject,'created',NEW.created,'ready',NEW.ready,'expanded',NEW.expanded));
END;

CREATE TRIGGER migration_journal_push_batches_delete AFTER DELETE ON push_batches
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('push_batches','delete',json_array(OLD.id),NULL,json_object('id',OLD.id,'semester',OLD.semester,'category',OLD.category,'subject',OLD.subject,'created',OLD.created,'ready',OLD.ready,'expanded',OLD.expanded),NULL);
END;

CREATE TRIGGER migration_journal_push_sources_insert AFTER INSERT ON push_sources
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('push_sources','insert',NULL,json_array(NEW.entity,NEW.source_id),NULL,json_object('entity',NEW.entity,'source_id',NEW.source_id,'batch',NEW.batch,'added_at',NEW.added_at));
END;

CREATE TRIGGER migration_journal_push_sources_update AFTER UPDATE ON push_sources
WHEN json_object('entity',OLD.entity,'source_id',OLD.source_id,'batch',OLD.batch,'added_at',OLD.added_at) IS NOT json_object('entity',NEW.entity,'source_id',NEW.source_id,'batch',NEW.batch,'added_at',NEW.added_at)
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('push_sources','update',json_array(OLD.entity,OLD.source_id),json_array(NEW.entity,NEW.source_id),json_object('entity',OLD.entity,'source_id',OLD.source_id,'batch',OLD.batch,'added_at',OLD.added_at),json_object('entity',NEW.entity,'source_id',NEW.source_id,'batch',NEW.batch,'added_at',NEW.added_at));
END;

CREATE TRIGGER migration_journal_push_sources_delete AFTER DELETE ON push_sources
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('push_sources','delete',json_array(OLD.entity,OLD.source_id),NULL,json_object('entity',OLD.entity,'source_id',OLD.source_id,'batch',OLD.batch,'added_at',OLD.added_at),NULL);
END;

CREATE TRIGGER migration_journal_push_jobs_insert AFTER INSERT ON push_jobs
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('push_jobs','insert',NULL,json_array(NEW.batch,NEW.device),NULL,json_object('batch',NEW.batch,'device',NEW.device,'due',NEW.due,'attempts',NEW.attempts,'lease',NEW.lease));
END;

CREATE TRIGGER migration_journal_push_jobs_update AFTER UPDATE ON push_jobs
WHEN json_object('batch',OLD.batch,'device',OLD.device,'due',OLD.due,'attempts',OLD.attempts,'lease',OLD.lease) IS NOT json_object('batch',NEW.batch,'device',NEW.device,'due',NEW.due,'attempts',NEW.attempts,'lease',NEW.lease)
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('push_jobs','update',json_array(OLD.batch,OLD.device),json_array(NEW.batch,NEW.device),json_object('batch',OLD.batch,'device',OLD.device,'due',OLD.due,'attempts',OLD.attempts,'lease',OLD.lease),json_object('batch',NEW.batch,'device',NEW.device,'due',NEW.due,'attempts',NEW.attempts,'lease',NEW.lease));
END;

CREATE TRIGGER migration_journal_push_jobs_delete AFTER DELETE ON push_jobs
BEGIN
  INSERT INTO migration_journal(entity,operation,old_key,new_key,before_json,after_json) VALUES ('push_jobs','delete',json_array(OLD.batch,OLD.device),NULL,json_object('batch',OLD.batch,'device',OLD.device,'due',OLD.due,'attempts',OLD.attempts,'lease',OLD.lease),NULL);
END;
