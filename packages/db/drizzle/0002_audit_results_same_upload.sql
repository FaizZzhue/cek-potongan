-- Ensure audit_results.order_line_id and optional fee_line_id belong to the same upload as audit_runs.
CREATE OR REPLACE FUNCTION validate_audit_result_same_upload()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  run_upload_id uuid;
  order_upload_id uuid;
  fee_order_id uuid;
BEGIN
  SELECT upload_id INTO run_upload_id FROM "audit_runs" WHERE id = NEW.run_id;
  SELECT upload_id INTO order_upload_id FROM "order_lines" WHERE id = NEW.order_line_id;

  IF run_upload_id IS NULL OR order_upload_id IS NULL OR run_upload_id <> order_upload_id THEN
    RAISE EXCEPTION 'audit_results.order_line_id (%) does not belong to audit_runs.upload_id (%)', NEW.order_line_id, run_upload_id
      USING ERRCODE = 'foreign_key_violation';
  END IF;

  IF NEW.fee_line_id IS NOT NULL THEN
    SELECT order_line_id INTO fee_order_id FROM "fee_lines" WHERE id = NEW.fee_line_id;
    IF fee_order_id IS NULL OR fee_order_id <> NEW.order_line_id THEN
      RAISE EXCEPTION 'audit_results.fee_line_id (%) does not belong to audit_results.order_line_id (%)', NEW.fee_line_id, NEW.order_line_id
        USING ERRCODE = 'foreign_key_violation';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER audit_results_same_upload_trg
BEFORE INSERT OR UPDATE ON "audit_results"
FOR EACH ROW
EXECUTE FUNCTION validate_audit_result_same_upload();
