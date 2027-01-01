-- REVIEW ONLY: narrow correction for the Jan 1, 2027 read-only ACL snapshot.
-- Never execute this file against any deployed database. Owner-approved activation
-- must separately recheck these exact preconditions, legacy clients and rollback.
BEGIN;
DO $$ BEGIN RAISE EXCEPTION 'NH7_LIBRARY_ACL_REVIEW_ONLY'; END $$;
-- FIXTURE-SQL-BEGIN
DO $preflight$
DECLARE v text; wanted text; actual text[];
BEGIN
  FOREACH v IN ARRAY ARRAY['public.nh7_library_items_v224','public.nh7_library_collections_public_v322'] LOOP
    wanted:=CASE WHEN v='public.nh7_library_items_v224' THEN '4c965d6f56977723b947abde52c5bf1a' ELSE '3a0b0f1a2c53dbbaa90d3b33b15c32d4' END;
    IF md5(pg_get_viewdef(v::regclass,true)) IS DISTINCT FROM wanted OR NOT EXISTS (
      SELECT FROM pg_class WHERE oid=v::regclass AND relkind='v' AND pg_get_userbyid(relowner)='postgres' AND reloptions IS NULL
    ) OR EXISTS (SELECT FROM pg_attribute WHERE attrelid=v::regclass AND attnum>0 AND NOT attisdropped AND attacl IS NOT NULL) THEN
      RAISE EXCEPTION 'NH7_LIBRARY_ACL_VIEW_DRIFT';
    END IF;
    SELECT array_agg(a.privilege_type ORDER BY a.privilege_type) INTO actual
    FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a
    WHERE c.oid=v::regclass AND a.grantee='authenticated'::regrole AND a.grantor=c.relowner AND NOT a.is_grantable;
    IF actual IS DISTINCT FROM ARRAY['DELETE','INSERT','MAINTAIN','SELECT','UPDATE']::text[] OR
       has_table_privilege('anon',v,'SELECT,INSERT,UPDATE,DELETE,MAINTAIN') THEN
       RAISE EXCEPTION 'NH7_LIBRARY_ACL_GRANT_DRIFT';
    END IF;
  END LOOP;
END $preflight$;
-- Keep SELECT, the original predicates, owner/service role, and every base-table
-- and RPC grant unchanged. Only remove the direct client write/maintenance grants.
REVOKE INSERT, UPDATE, DELETE, MAINTAIN ON public.nh7_library_items_v224, public.nh7_library_collections_public_v322 FROM authenticated;
DO $postflight$
DECLARE v text;
BEGIN
  FOREACH v IN ARRAY ARRAY['public.nh7_library_items_v224','public.nh7_library_collections_public_v322'] LOOP
    IF NOT has_table_privilege('authenticated',v,'SELECT') OR
      has_table_privilege('authenticated',v,'INSERT,UPDATE,DELETE,MAINTAIN') OR
      has_table_privilege('anon',v,'SELECT,INSERT,UPDATE,DELETE,MAINTAIN') THEN
      RAISE EXCEPTION 'NH7_LIBRARY_ACL_EFFECTIVE_GRANT_DRIFT';
    END IF;
  END LOOP;
END $postflight$;
-- FIXTURE-SQL-END
ROLLBACK;
