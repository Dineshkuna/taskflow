package integration_test

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"

	"github.com/jmoiron/sqlx"
	_ "github.com/lib/pq"
	"github.com/taskflow/api/internal/config"
	"github.com/taskflow/api/internal/server"
)

var testServer http.Handler
var testDB *sqlx.DB

func TestMain(m *testing.M) {
	dbURL := os.Getenv("TEST_DATABASE_URL")
	if dbURL == "" {
		dbURL = "postgres://taskflow:taskflow_secret@localhost:5432/taskflow_test?sslmode=disable"
	}

	var err error
	testDB, err = sqlx.Connect("postgres", dbURL)
	if err != nil {
		fmt.Printf("skipping integration tests: cannot connect to database: %v\n", err)
		os.Exit(0)
	}

	cfg := &config.Config{
		DatabaseURL: dbURL,
		JWTSecret:   "test_secret",
		Port:        "8080",
		Env:         "test",
	}
	testServer = server.New(cfg, testDB, nil)

	// Clean up test data before running
	testDB.Exec(`DELETE FROM tasks`)
	testDB.Exec(`DELETE FROM projects`)
	testDB.Exec(`DELETE FROM users`)

	code := m.Run()

	testDB.Exec(`DELETE FROM tasks`)
	testDB.Exec(`DELETE FROM projects`)
	testDB.Exec(`DELETE FROM users`)

	os.Exit(code)
}

func post(t *testing.T, path string, body any, token string) *httptest.ResponseRecorder {
	t.Helper()
	b, _ := json.Marshal(body)
	req := httptest.NewRequest(http.MethodPost, path, bytes.NewReader(b))
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	w := httptest.NewRecorder()
	testServer.ServeHTTP(w, req)
	return w
}

func get(t *testing.T, path, token string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(http.MethodGet, path, nil)
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	w := httptest.NewRecorder()
	testServer.ServeHTTP(w, req)
	return w
}

// ── Test 1: Register ──────────────────────────────────────────────────────────

func TestRegister(t *testing.T) {
	w := post(t, "/auth/register", map[string]string{
		"name":     "Test User",
		"email":    "register_test@example.com",
		"password": "password123",
	}, "")

	if w.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d: %s", w.Code, w.Body.String())
	}

	var resp map[string]any
	json.Unmarshal(w.Body.Bytes(), &resp)

	if resp["token"] == nil {
		t.Fatal("expected token in response")
	}
	if resp["user"] == nil {
		t.Fatal("expected user in response")
	}
}

// ── Test 2: Register duplicate email ─────────────────────────────────────────

func TestRegisterDuplicateEmail(t *testing.T) {
	body := map[string]string{
		"name":     "Dup User",
		"email":    "dup@example.com",
		"password": "password123",
	}
	post(t, "/auth/register", body, "")
	w := post(t, "/auth/register", body, "")

	if w.Code != http.StatusBadRequest {
		t.Fatalf("expected 400, got %d", w.Code)
	}
}

// ── Test 3: Login ─────────────────────────────────────────────────────────────

func TestLogin(t *testing.T) {
	post(t, "/auth/register", map[string]string{
		"name":     "Login User",
		"email":    "login_test@example.com",
		"password": "password123",
	}, "")

	w := post(t, "/auth/login", map[string]string{
		"email":    "login_test@example.com",
		"password": "password123",
	}, "")

	if w.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d: %s", w.Code, w.Body.String())
	}

	var resp map[string]any
	json.Unmarshal(w.Body.Bytes(), &resp)
	if resp["token"] == nil {
		t.Fatal("expected token in login response")
	}
}

// ── Test 4: Login wrong password ─────────────────────────────────────────────

func TestLoginWrongPassword(t *testing.T) {
	post(t, "/auth/register", map[string]string{
		"name":     "Wrong Pass",
		"email":    "wrongpass@example.com",
		"password": "correct_password",
	}, "")

	w := post(t, "/auth/login", map[string]string{
		"email":    "wrongpass@example.com",
		"password": "wrong_password",
	}, "")

	if w.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401, got %d", w.Code)
	}
}

// ── Test 5: Protected route without token ─────────────────────────────────────

func TestProtectedRouteNoToken(t *testing.T) {
	w := get(t, "/projects", "")
	if w.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401, got %d", w.Code)
	}
}

// ── Test 6: Full project + task flow ─────────────────────────────────────────

func TestProjectAndTaskFlow(t *testing.T) {
	// Register
	rw := post(t, "/auth/register", map[string]string{
		"name":     "Flow User",
		"email":    "flow@example.com",
		"password": "password123",
	}, "")
	var authResp map[string]any
	json.Unmarshal(rw.Body.Bytes(), &authResp)
	token := authResp["token"].(string)

	// Create project
	pw := post(t, "/projects", map[string]string{
		"name":        "Test Project",
		"description": "A test project",
	}, token)
	if pw.Code != http.StatusCreated {
		t.Fatalf("expected 201 creating project, got %d: %s", pw.Code, pw.Body.String())
	}
	var project map[string]any
	json.Unmarshal(pw.Body.Bytes(), &project)
	projectID := project["id"].(string)

	// List projects
	lw := get(t, "/projects", token)
	if lw.Code != http.StatusOK {
		t.Fatalf("expected 200 listing projects, got %d", lw.Code)
	}

	// Create task
	tw := post(t, fmt.Sprintf("/projects/%s/tasks", projectID), map[string]string{
		"title":    "Test Task",
		"priority": "high",
	}, token)
	if tw.Code != http.StatusCreated {
		t.Fatalf("expected 201 creating task, got %d: %s", tw.Code, tw.Body.String())
	}
	var task map[string]any
	json.Unmarshal(tw.Body.Bytes(), &task)

	if task["status"] != "todo" {
		t.Fatalf("expected status todo, got %v", task["status"])
	}
}
