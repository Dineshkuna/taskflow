package store

import (
	"database/sql"
	"fmt"

	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
	"github.com/taskflow/api/internal/handlers"
	"github.com/taskflow/api/internal/models"
)

type Store struct {
	db *sqlx.DB
}

func New(db *sqlx.DB) *Store {
	return &Store{db: db}
}

// ── Auth ──────────────────────────────────────────────────────────────────────

func (s *Store) CreateUser(name, email, hashedPassword string) (*models.User, error) {
	var user models.User
	err := s.db.QueryRowx(
		`INSERT INTO users (id, name, email, password) VALUES (gen_random_uuid(), $1, $2, $3)
		 RETURNING id, name, email, password, created_at`,
		name, email, hashedPassword,
	).StructScan(&user)
	return &user, err
}

func (s *Store) GetUserByEmail(email string) (*models.User, error) {
	var user models.User
	err := s.db.QueryRowx(`SELECT id, name, email, password, created_at FROM users WHERE email = $1`, email).StructScan(&user)
	if err == sql.ErrNoRows {
		return nil, fmt.Errorf("user not found")
	}
	return &user, err
}

// ── Projects ─────────────────────────────────────────────────────────────────

func (s *Store) ListProjects(userID uuid.UUID) ([]models.Project, error) {
	var projects []models.Project
	err := s.db.Select(&projects,
		`SELECT DISTINCT p.id, p.name, p.description, p.owner_id, p.created_at
		 FROM projects p
		 LEFT JOIN tasks t ON t.project_id = p.id
		 WHERE p.owner_id = $1 OR t.assignee_id = $1
		 ORDER BY p.created_at DESC`,
		userID,
	)
	if err != nil {
		return nil, err
	}
	if projects == nil {
		projects = []models.Project{}
	}
	return projects, nil
}

func (s *Store) CreateProject(name string, description *string, ownerID uuid.UUID) (*models.Project, error) {
	var project models.Project
	err := s.db.QueryRowx(
		`INSERT INTO projects (id, name, description, owner_id) VALUES (gen_random_uuid(), $1, $2, $3)
		 RETURNING id, name, description, owner_id, created_at`,
		name, description, ownerID,
	).StructScan(&project)
	return &project, err
}

func (s *Store) GetProjectByID(id uuid.UUID) (*models.Project, error) {
	var project models.Project
	err := s.db.QueryRowx(
		`SELECT id, name, description, owner_id, created_at FROM projects WHERE id = $1`, id,
	).StructScan(&project)
	if err == sql.ErrNoRows {
		return nil, fmt.Errorf("project not found")
	}
	if err != nil {
		return nil, err
	}

	// Load tasks
	var tasks []models.Task
	if err := s.db.Select(&tasks,
		`SELECT id, title, description, status, priority, project_id, assignee_id, due_date, created_at, updated_at
		 FROM tasks WHERE project_id = $1 ORDER BY created_at DESC`, id,
	); err != nil {
		return nil, err
	}
	if tasks == nil {
		tasks = []models.Task{}
	}
	project.Tasks = tasks

	return &project, nil
}

func (s *Store) UpdateProject(id uuid.UUID, name string, description *string) (*models.Project, error) {
	var project models.Project
	err := s.db.QueryRowx(
		`UPDATE projects SET name = $1, description = $2 WHERE id = $3
		 RETURNING id, name, description, owner_id, created_at`,
		name, description, id,
	).StructScan(&project)
	return &project, err
}

func (s *Store) DeleteProject(id uuid.UUID) error {
	_, err := s.db.Exec(`DELETE FROM projects WHERE id = $1`, id)
	return err
}

func (s *Store) GetProjectStats(id uuid.UUID) (*models.ProjectStats, error) {
	stats := &models.ProjectStats{
		ByStatus:   make(map[string]int),
		ByAssignee: make(map[string]models.AssigneeStats),
	}

	// Status counts
	rows, err := s.db.Query(
		`SELECT status, COUNT(*) FROM tasks WHERE project_id = $1 GROUP BY status`, id,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var status string
		var count int
		rows.Scan(&status, &count)
		stats.ByStatus[status] = count
	}

	// Assignee counts
	arows, err := s.db.Query(
		`SELECT u.id, u.name, COUNT(t.id) as count
		 FROM tasks t
		 JOIN users u ON u.id = t.assignee_id
		 WHERE t.project_id = $1 AND t.assignee_id IS NOT NULL
		 GROUP BY u.id, u.name`, id,
	)
	if err != nil {
		return nil, err
	}
	defer arows.Close()
	for arows.Next() {
		var uid, name string
		var count int
		arows.Scan(&uid, &name, &count)
		stats.ByAssignee[uid] = models.AssigneeStats{Name: name, Count: count}
	}

	return stats, nil
}

// ── Tasks ─────────────────────────────────────────────────────────────────────

func (s *Store) ListTasks(projectID uuid.UUID, status, assignee string, page, limit int) ([]models.Task, int, error) {
	query := `SELECT id, title, description, status, priority, project_id, assignee_id, due_date, created_at, updated_at
	          FROM tasks WHERE project_id = $1`
	countQuery := `SELECT COUNT(*) FROM tasks WHERE project_id = $1`
	args := []interface{}{projectID}
	argIdx := 2

	if status != "" {
		query += fmt.Sprintf(` AND status = $%d`, argIdx)
		countQuery += fmt.Sprintf(` AND status = $%d`, argIdx)
		args = append(args, status)
		argIdx++
	}
	if assignee != "" {
		query += fmt.Sprintf(` AND assignee_id = $%d`, argIdx)
		countQuery += fmt.Sprintf(` AND assignee_id = $%d`, argIdx)
		args = append(args, assignee)
		argIdx++
	}

	var total int
	if err := s.db.QueryRow(countQuery, args...).Scan(&total); err != nil {
		return nil, 0, err
	}

	query += fmt.Sprintf(` ORDER BY created_at DESC LIMIT $%d OFFSET $%d`, argIdx, argIdx+1)
	args = append(args, limit, (page-1)*limit)

	var tasks []models.Task
	if err := s.db.Select(&tasks, query, args...); err != nil {
		return nil, 0, err
	}
	if tasks == nil {
		tasks = []models.Task{}
	}
	return tasks, total, nil
}

func (s *Store) CreateTask(projectID uuid.UUID, input handlers.CreateTaskInput) (*models.Task, error) {
	var task models.Task
	err := s.db.QueryRowx(
		`INSERT INTO tasks (id, title, description, status, priority, project_id, assignee_id, due_date)
		 VALUES (gen_random_uuid(), $1, $2, 'todo', $3, $4, $5, $6)
		 RETURNING id, title, description, status, priority, project_id, assignee_id, due_date, created_at, updated_at`,
		input.Title, input.Description, input.Priority, projectID, input.AssigneeID, input.DueDate,
	).StructScan(&task)
	return &task, err
}

func (s *Store) GetTaskByID(id uuid.UUID) (*models.Task, error) {
	var task models.Task
	err := s.db.QueryRowx(
		`SELECT id, title, description, status, priority, project_id, assignee_id, due_date, created_at, updated_at
		 FROM tasks WHERE id = $1`, id,
	).StructScan(&task)
	if err == sql.ErrNoRows {
		return nil, fmt.Errorf("task not found")
	}
	return &task, err
}

func (s *Store) UpdateTask(id uuid.UUID, input handlers.UpdateTaskInput) (*models.Task, error) {
	// Build dynamic update
	setClauses := []string{"updated_at = NOW()"}
	args := []interface{}{}
	idx := 1

	if input.Title != nil {
		setClauses = append(setClauses, fmt.Sprintf("title = $%d", idx))
		args = append(args, *input.Title)
		idx++
	}
	if input.Description != nil {
		setClauses = append(setClauses, fmt.Sprintf("description = $%d", idx))
		args = append(args, *input.Description)
		idx++
	}
	if input.Status != nil {
		setClauses = append(setClauses, fmt.Sprintf("status = $%d", idx))
		args = append(args, *input.Status)
		idx++
	}
	if input.Priority != nil {
		setClauses = append(setClauses, fmt.Sprintf("priority = $%d", idx))
		args = append(args, *input.Priority)
		idx++
	}
	if input.AssigneeID != nil {
		setClauses = append(setClauses, fmt.Sprintf("assignee_id = $%d", idx))
		args = append(args, *input.AssigneeID)
		idx++
	}
	if input.DueDate != nil {
		setClauses = append(setClauses, fmt.Sprintf("due_date = $%d", idx))
		args = append(args, *input.DueDate)
		idx++
	}

	query := fmt.Sprintf(
		`UPDATE tasks SET %s WHERE id = $%d
		 RETURNING id, title, description, status, priority, project_id, assignee_id, due_date, created_at, updated_at`,
		joinClauses(setClauses), idx,
	)
	args = append(args, id)

	var task models.Task
	err := s.db.QueryRowx(query, args...).StructScan(&task)
	return &task, err
}

func (s *Store) DeleteTask(id uuid.UUID) error {
	_, err := s.db.Exec(`DELETE FROM tasks WHERE id = $1`, id)
	return err
}

func joinClauses(clauses []string) string {
	result := ""
	for i, c := range clauses {
		if i > 0 {
			result += ", "
		}
		result += c
	}
	return result
}
