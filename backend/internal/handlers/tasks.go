package handlers

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"strconv"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/taskflow/api/internal/middleware"
	"github.com/taskflow/api/internal/models"
	"github.com/taskflow/api/internal/response"
)

type TaskHandler struct {
	projectStore ProjectStore
	store        TaskStore
}

type TaskStore interface {
	ListTasks(projectID uuid.UUID, status, assignee string, page, limit int) ([]models.Task, int, error)
	CreateTask(projectID uuid.UUID, req CreateTaskInput) (*models.Task, error)
	GetTaskByID(id uuid.UUID) (*models.Task, error)
	UpdateTask(id uuid.UUID, req UpdateTaskInput) (*models.Task, error)
	DeleteTask(id uuid.UUID) error
}

type CreateTaskInput struct {
	Title       string
	Description *string
	Priority    models.TaskPriority
	AssigneeID  *uuid.UUID
	DueDate     *string
}

type UpdateTaskInput struct {
	Title       *string
	Description *string
	Status      *models.TaskStatus
	Priority    *models.TaskPriority
	AssigneeID  *uuid.UUID
	DueDate     *string
}

func NewTaskHandler(projectStore ProjectStore, taskStore TaskStore) *TaskHandler {
	return &TaskHandler{projectStore: projectStore, store: taskStore}
}

func (h *TaskHandler) List(w http.ResponseWriter, r *http.Request) {
	projectID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		response.NotFound(w)
		return
	}

	if _, err := h.projectStore.GetProjectByID(projectID); err != nil {
		response.NotFound(w)
		return
	}

	status := r.URL.Query().Get("status")
	assignee := r.URL.Query().Get("assignee")
	page, _ := strconv.Atoi(r.URL.Query().Get("page"))
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	if page < 1 {
		page = 1
	}
	if limit < 1 || limit > 100 {
		limit = 20
	}

	tasks, total, err := h.store.ListTasks(projectID, status, assignee, page, limit)
	if err != nil {
		slog.Error("list tasks error", "error", err)
		response.InternalError(w)
		return
	}

	response.JSON(w, http.StatusOK, map[string]any{
		"tasks": tasks,
		"pagination": map[string]any{
			"total": total,
			"page":  page,
			"limit": limit,
		},
	})
}

func (h *TaskHandler) Create(w http.ResponseWriter, r *http.Request) {
	projectID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		response.NotFound(w)
		return
	}

	if _, err := h.projectStore.GetProjectByID(projectID); err != nil {
		response.NotFound(w)
		return
	}

	var req struct {
		Title       string              `json:"title"`
		Description *string             `json:"description"`
		Priority    models.TaskPriority `json:"priority"`
		AssigneeID  *string             `json:"assignee_id"`
		DueDate     *string             `json:"due_date"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		response.Error(w, http.StatusBadRequest, "invalid request body")
		return
	}

	fields := map[string]string{}
	if req.Title == "" {
		fields["title"] = "is required"
	}
	validPriorities := map[models.TaskPriority]bool{
		models.PriorityLow: true, models.PriorityMedium: true, models.PriorityHigh: true,
	}
	if req.Priority == "" {
		req.Priority = models.PriorityMedium
	} else if !validPriorities[req.Priority] {
		fields["priority"] = "must be low, medium, or high"
	}
	if len(fields) > 0 {
		response.ValidationError(w, fields)
		return
	}

	input := CreateTaskInput{
		Title:       req.Title,
		Description: req.Description,
		Priority:    req.Priority,
		DueDate:     req.DueDate,
	}
	if req.AssigneeID != nil {
		aid, err := uuid.Parse(*req.AssigneeID)
		if err != nil {
			response.ValidationError(w, map[string]string{"assignee_id": "invalid UUID"})
			return
		}
		input.AssigneeID = &aid
	}

	task, err := h.store.CreateTask(projectID, input)
	if err != nil {
		slog.Error("create task error", "error", err)
		response.InternalError(w)
		return
	}

	response.JSON(w, http.StatusCreated, task)
}

func (h *TaskHandler) Update(w http.ResponseWriter, r *http.Request) {
	taskID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		response.NotFound(w)
		return
	}

	if _, err := h.store.GetTaskByID(taskID); err != nil {
		response.NotFound(w)
		return
	}

	var req struct {
		Title       *string              `json:"title"`
		Description *string              `json:"description"`
		Status      *models.TaskStatus   `json:"status"`
		Priority    *models.TaskPriority `json:"priority"`
		AssigneeID  *string              `json:"assignee_id"`
		DueDate     *string              `json:"due_date"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		response.Error(w, http.StatusBadRequest, "invalid request body")
		return
	}

	fields := map[string]string{}
	if req.Status != nil {
		validStatuses := map[models.TaskStatus]bool{
			models.StatusTodo: true, models.StatusInProgress: true, models.StatusDone: true,
		}
		if !validStatuses[*req.Status] {
			fields["status"] = "must be todo, in_progress, or done"
		}
	}
	if req.Priority != nil {
		validPriorities := map[models.TaskPriority]bool{
			models.PriorityLow: true, models.PriorityMedium: true, models.PriorityHigh: true,
		}
		if !validPriorities[*req.Priority] {
			fields["priority"] = "must be low, medium, or high"
		}
	}
	if len(fields) > 0 {
		response.ValidationError(w, fields)
		return
	}

	input := UpdateTaskInput{
		Title:       req.Title,
		Description: req.Description,
		Status:      req.Status,
		Priority:    req.Priority,
		DueDate:     req.DueDate,
	}
	if req.AssigneeID != nil {
		aid, err := uuid.Parse(*req.AssigneeID)
		if err != nil {
			response.ValidationError(w, map[string]string{"assignee_id": "invalid UUID"})
			return
		}
		input.AssigneeID = &aid
	}

	task, err := h.store.UpdateTask(taskID, input)
	if err != nil {
		slog.Error("update task error", "error", err)
		response.InternalError(w)
		return
	}

	response.JSON(w, http.StatusOK, task)
}

func (h *TaskHandler) Delete(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)

	taskID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		response.NotFound(w)
		return
	}

	task, err := h.store.GetTaskByID(taskID)
	if err != nil {
		response.NotFound(w)
		return
	}

	// Allow project owner or task assignee to delete
	project, err := h.projectStore.GetProjectByID(task.ProjectID)
	if err != nil {
		response.NotFound(w)
		return
	}

	if project.OwnerID != userID {
		response.Forbidden(w)
		return
	}

	if err := h.store.DeleteTask(taskID); err != nil {
		slog.Error("delete task error", "error", err)
		response.InternalError(w)
		return
	}

	w.WriteHeader(http.StatusNoContent)
}
