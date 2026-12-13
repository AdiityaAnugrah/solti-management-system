ALTER TABLE app_users ADD CONSTRAINT app_users_role_fk FOREIGN KEY (role) REFERENCES app_roles(code);
ALTER TABLE app_roles ADD CONSTRAINT app_roles_level_range CHECK (level >= 1 AND level <= 100);
