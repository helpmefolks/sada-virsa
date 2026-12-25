CREATE TABLE "access_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
	"by_id" text,
	"by_name" text,
	"did" text NOT NULL,
	"whom_id" text,
	"whom_name" text,
	"about" text
);
--> statement-breakpoint
CREATE TABLE "change_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
	"saved_at" timestamp with time zone DEFAULT now() NOT NULL,
	"by_id" text,
	"by_name" text,
	"table_name" text NOT NULL,
	"record_id" text NOT NULL,
	"did" text NOT NULL,
	"before" jsonb,
	"after" jsonb
);
--> statement-breakpoint
CREATE INDEX "change_log_record_idx" ON "change_log" USING btree ("table_name","record_id");--> statement-breakpoint
-- Writes one line for every row added, changed or deleted, in the same transaction, so the log and the data can't disagree.
-- The site says who is saving in app.user (saving in src/lib/save.ts). app.quiet is for filling an empty database from a download.
CREATE FUNCTION "note_change"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
	old_row jsonb;
	new_row jsonb;
	it jsonb;
	who text;
	who_name text;
	-- Not a change to what the site shows
	quiet text[] := ARRAY['created_at', 'updated_at', 'created_by', 'author_id', 'linked_user_id'];
BEGIN
	IF current_setting('app.quiet', true) = 'on' THEN RETURN NULL; END IF;
	IF TG_OP <> 'INSERT' THEN old_row := to_jsonb(OLD); END IF;
	IF TG_OP <> 'DELETE' THEN new_row := to_jsonb(NEW); END IF;
	it := coalesce(new_row, old_row);
	who := nullif(current_setting('app.user', true), '');
	IF who IS NULL AND TG_OP = 'INSERT' THEN who := it->>'created_by'; END IF;
	SELECT name INTO who_name FROM "user" WHERE id = who;

	-- Who can edit a family, and which person an account is, belong to the other log
	IF TG_TABLE_NAME = 'family_owner' THEN
		INSERT INTO access_log (by_id, by_name, did, whom_id, whom_name, about)
		SELECT who, who_name, CASE TG_OP WHEN 'INSERT' THEN 'owner-added' ELSE 'owner-removed' END, u.id, u.name, (SELECT surname FROM family WHERE id = (it->>'family_id')::uuid)
		FROM "user" u WHERE u.id = it->>'user_id'; -- nothing when the account itself is deleted, which has a line of its own
		RETURN NULL;
	END IF;
	IF TG_TABLE_NAME = 'person' AND TG_OP = 'UPDATE' AND old_row->>'linked_user_id' IS DISTINCT FROM new_row->>'linked_user_id' THEN
		INSERT INTO access_log (by_id, by_name, did, whom_id, whom_name, about)
		SELECT who, who_name, CASE WHEN new_row->>'linked_user_id' IS NULL THEN 'unlinked' ELSE 'linked' END, u.id, u.name, coalesce(it->>'current_name', it->>'birth_name')
		FROM "user" u WHERE u.id = coalesce(new_row->>'linked_user_id', old_row->>'linked_user_id');
	END IF;

	IF TG_OP = 'UPDATE' AND old_row - quiet = new_row - quiet THEN RETURN NULL; END IF;

	-- Taking someone off a photo or story
	IF TG_OP = 'DELETE' AND it->>'id' IS NULL THEN
		INSERT INTO change_log (by_id, by_name, table_name, record_id, did, before)
		VALUES (who, who_name, TG_TABLE_NAME, coalesce(it->>'media_id', it->>'story_id'), 'deleted', old_row);
		RETURN NULL;
	END IF;

	-- Deleted for good: what was known goes from the log too. Only the name of a person stays, on this line.
	IF TG_OP = 'DELETE' THEN
		UPDATE change_log SET before = NULL, after = NULL WHERE table_name = TG_TABLE_NAME AND record_id = it->>'id';
		INSERT INTO change_log (by_id, by_name, table_name, record_id, did, before)
		VALUES (who, who_name, TG_TABLE_NAME, it->>'id', 'erased', CASE TG_TABLE_NAME WHEN 'person' THEN jsonb_build_object('birth_name', it->>'birth_name', 'current_name', it->>'current_name') END);
		RETURN NULL;
	END IF;

	INSERT INTO change_log (by_id, by_name, table_name, record_id, did, before, after)
	VALUES (who, who_name, TG_TABLE_NAME, coalesce(it->>'id', it->>'media_id', it->>'story_id'),
		CASE WHEN TG_OP = 'INSERT' THEN 'added' WHEN old_row->>'deleted_at' IS NULL AND new_row->>'deleted_at' IS NOT NULL THEN 'deleted' ELSE 'changed' END,
		old_row, new_row);
	RETURN NULL;
END $$;
--> statement-breakpoint
-- What is known about everything saved before today
DO $$
DECLARE t text;
BEGIN
	FOREACH t IN ARRAY ARRAY['family', 'person', 'marriage', 'parent_child', 'event', 'place', 'media', 'story'] LOOP
		EXECUTE format('INSERT INTO change_log (at, saved_at, by_id, by_name, table_name, record_id, did)
			SELECT r.created_at, r.created_at, r.created_by, u.name, %L, r.id::text, ''added'' FROM %I r LEFT JOIN "user" u ON u.id = r.created_by
			UNION ALL SELECT r.updated_at, date_trunc(''second'', r.updated_at), NULL, NULL, %L, r.id::text, ''changed'' FROM %I r WHERE r.deleted_at IS NULL AND r.updated_at > r.created_at + interval ''10 seconds''
			UNION ALL SELECT r.deleted_at, date_trunc(''second'', r.deleted_at), NULL, NULL, %L, r.id::text, ''deleted'' FROM %I r WHERE r.deleted_at IS NOT NULL', t, t, t, t, t, t);
	END LOOP;
	INSERT INTO access_log (at, did, whom_id, whom_name) SELECT created_at AT TIME ZONE 'UTC', 'created', id, name FROM "user";
	FOREACH t IN ARRAY ARRAY['family', 'person', 'marriage', 'parent_child', 'event', 'place', 'media', 'media_person', 'story', 'story_person', 'source', 'family_owner'] LOOP
		EXECUTE format('CREATE TRIGGER note_change AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION note_change()', t);
	END LOOP;
END $$;
