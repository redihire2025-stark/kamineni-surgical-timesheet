-- Run on a Neon branch with Neon Auth and the Data API enabled.
CREATE TABLE profiles (
  user_id text PRIMARY KEY DEFAULT auth.user_id(),
  emp_id text NOT NULL UNIQUE CHECK (length(emp_id) BETWEEN 1 AND 40),
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
  designation text NOT NULL,
  is_admin boolean NOT NULL DEFAULT false,
  is_approved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE timesheet_entries (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id text NOT NULL DEFAULT auth.user_id() REFERENCES profiles(user_id),
  work_date date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL CHECK (end_time <> start_time),
  activity text NOT NULL,
  procedure_name text NOT NULL DEFAULT '',
  ot_number text NOT NULL DEFAULT '',
  surgery_role text NOT NULL DEFAULT '',
  patient_uhid text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX timesheet_entries_user_date ON timesheet_entries (user_id, work_date);
CREATE FUNCTION is_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
  AS $$ SELECT EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.user_id() AND is_admin) $$;
CREATE FUNCTION is_approved() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
  AS $$ SELECT EXISTS (SELECT 1 FROM profiles WHERE user_id = auth.user_id() AND is_approved) $$;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE timesheet_entries ENABLE ROW LEVEL SECURITY;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT (emp_id, name, designation), UPDATE (is_approved) ON profiles TO authenticated;
GRANT SELECT, DELETE,
  INSERT (work_date, start_time, end_time, activity, procedure_name, ot_number, surgery_role, patient_uhid, notes),
  UPDATE (work_date, start_time, end_time, activity, procedure_name, ot_number, surgery_role, patient_uhid, notes)
  ON timesheet_entries TO authenticated;
CREATE POLICY p_read ON profiles FOR SELECT TO authenticated USING (user_id = auth.user_id() OR is_admin());
CREATE POLICY p_register ON profiles FOR INSERT TO authenticated WITH CHECK (user_id = auth.user_id() AND NOT is_admin AND NOT is_approved);
CREATE POLICY p_approve ON profiles FOR UPDATE TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY e_read ON timesheet_entries FOR SELECT TO authenticated USING ((user_id = auth.user_id() AND is_approved()) OR is_admin());
CREATE POLICY e_add ON timesheet_entries FOR INSERT TO authenticated WITH CHECK (user_id = auth.user_id() AND is_approved());
CREATE POLICY e_edit ON timesheet_entries FOR UPDATE TO authenticated USING (user_id = auth.user_id() AND is_approved()) WITH CHECK (user_id = auth.user_id());
CREATE POLICY e_delete ON timesheet_entries FOR DELETE TO authenticated USING (user_id = auth.user_id() AND is_approved());
