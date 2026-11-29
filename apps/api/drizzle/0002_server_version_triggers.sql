CREATE OR REPLACE FUNCTION bump_server_version() RETURNS trigger AS $$
BEGIN
  NEW.updated_at := now();
  NEW.server_version := nextval(
    pg_get_serial_sequence(
      format('%I.%I', TG_TABLE_SCHEMA, TG_TABLE_NAME),
      'server_version'
    )
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER accounts_bump_server_version
  BEFORE UPDATE ON accounts
  FOR EACH ROW EXECUTE FUNCTION bump_server_version();

CREATE TRIGGER categories_bump_server_version
  BEFORE UPDATE ON categories
  FOR EACH ROW EXECUTE FUNCTION bump_server_version();

CREATE TRIGGER goals_bump_server_version
  BEFORE UPDATE ON goals
  FOR EACH ROW EXECUTE FUNCTION bump_server_version();

CREATE TRIGGER income_sources_bump_server_version
  BEFORE UPDATE ON income_sources
  FOR EACH ROW EXECUTE FUNCTION bump_server_version();

CREATE TRIGGER periods_bump_server_version
  BEFORE UPDATE ON periods
  FOR EACH ROW EXECUTE FUNCTION bump_server_version();

CREATE TRIGGER recurring_items_bump_server_version
  BEFORE UPDATE ON recurring_items
  FOR EACH ROW EXECUTE FUNCTION bump_server_version();

CREATE TRIGGER transactions_bump_server_version
  BEFORE UPDATE ON transactions
  FOR EACH ROW EXECUTE FUNCTION bump_server_version();

CREATE TRIGGER user_settings_bump_server_version
  BEFORE UPDATE ON user_settings
  FOR EACH ROW EXECUTE FUNCTION bump_server_version();
