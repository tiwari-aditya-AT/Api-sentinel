-- Display names are labels, not credentials: different people may share one.
-- Drop any single-column unique constraint on app_users.name, whatever name
-- the database originally gave it (Flyway or Hibernate created).
DO $$
DECLARE
    constraint_name text;
BEGIN
    FOR constraint_name IN
        SELECT con.conname
        FROM pg_constraint con
        JOIN pg_class rel ON rel.oid = con.conrelid
        JOIN pg_attribute att
          ON att.attrelid = rel.oid
         AND att.attnum = ANY (con.conkey)
        WHERE rel.relname = 'app_users'
          AND con.contype = 'u'
          AND att.attname = 'name'
          AND array_length(con.conkey, 1) = 1
    LOOP
        EXECUTE format(
            'ALTER TABLE app_users DROP CONSTRAINT %I',
            constraint_name
        );
    END LOOP;
END
$$;
