-- Seed data for TaskFlow
-- Password for all users: password123 (bcrypt cost 12)

INSERT INTO users (id, name, email, password) VALUES
  ('00000000-0000-0000-0000-000000000001', 'Test User',  'test@example.com',  '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj6hsxq/BKSS'),
  ('00000000-0000-0000-0000-000000000002', 'Alice Smith', 'alice@example.com', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj6hsxq/BKSS')
ON CONFLICT (email) DO NOTHING;

INSERT INTO projects (id, name, description, owner_id) VALUES
  ('00000000-0000-0000-0000-000000000010', 'Website Redesign', 'Q2 redesign of the marketing site', '00000000-0000-0000-0000-000000000001')
ON CONFLICT DO NOTHING;

INSERT INTO tasks (id, title, description, status, priority, project_id, assignee_id, due_date) VALUES
  ('00000000-0000-0000-0000-000000000020', 'Design new homepage',     'Wireframes and mockups for the new homepage layout',  'done',        'high',   '00000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000001', '2026-04-10'),
  ('00000000-0000-0000-0000-000000000021', 'Implement auth flow',     'JWT-based login and registration pages',              'in_progress', 'high',   '00000000-0000-0000-0000-000000000010', '00000000-0000-0000-0000-000000000002', '2026-04-20'),
  ('00000000-0000-0000-0000-000000000022', 'Write API documentation', 'Document all REST endpoints with request/response examples', 'todo', 'medium', '00000000-0000-0000-0000-000000000010', NULL,                                   '2026-04-30')
ON CONFLICT DO NOTHING;
