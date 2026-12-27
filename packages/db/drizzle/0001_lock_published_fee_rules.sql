-- Prevent UPDATE or DELETE on published fee_rules rows (published_at IS NOT NULL).
CREATE OR REPLACE FUNCTION prevent_published_fee_rule_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.published_at IS NOT NULL THEN
    RAISE EXCEPTION 'Published fee_rules row (%) is immutable and cannot be modified or deleted', OLD.id
      USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER fee_rules_lock_published_trg
BEFORE UPDATE OR DELETE ON "fee_rules"
FOR EACH ROW
EXECUTE FUNCTION prevent_published_fee_rule_mutation();
