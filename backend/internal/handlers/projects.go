package handlers

import (
	"encoding/json"
	"log/slog"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/taskflow/api/internal/middleware"
	"github.com/taskflow/api/internal/models"
	"github.com/taskflow/api/internal/response"
)

type ProjectHandler struct {
	store ProjectStore
}

type ProjectStore interface {
	ListProjects(userID uuid.UUID) ([]models.Project, error)
	CreateProject(name string, description *string, ownerID uuid.UUID) (*models.Project, error)
	GetProjectByID(id uuid.UUID) (*models.Project, error)
	UpdateProject(id uuid.UUID, name string, description *string) (*models.Project, error)
	DeleteProject(id uuid.UUID) error
	GetProjectStats(id uuid.UUID) (*models.ProjectStats, error)
}

func NewProjectHandler(store ProjectStore) *ProjectHandler {
	return &ProjectHandler{store: store}
}

func (h *ProjectHandler) List(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)

	projects, err := h.store.ListProjects(userID)
	if err != nil {
		slog.Error("list projects error", "error", err)
		response.InternalError(w)
		return
	}

	response.JSON(w, http.StatusOK, map[string]any{"projects": projects})
}

func (h *ProjectHandler) Create(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)

	var req struct {
		Name        string  `json:"name"`
		Description *string `json:"description"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		response.Error(w, http.StatusBadRequest, "invalid request body")
		return
	}

	if req.Name == "" {
		response.ValidationError(w, map[string]string{"name": "is required"})
		return
	}

	project, err := h.store.CreateProject(req.Name, req.Description, userID)
	if err != nil {
		slog.Error("create project error", "error", err)
		response.InternalError(w)
		return
	}

	response.JSON(w, http.StatusCreated, project)
}

func (h *ProjectHandler) Get(w http.ResponseWriter, r *http.Request) {
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		response.NotFound(w)
		return
	}

	project, err := h.store.GetProjectByID(id)
	if err != nil {
		response.NotFound(w)
		return
	}

	response.JSON(w, http.StatusOK, project)
}

func (h *ProjectHandler) Update(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)

	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		response.NotFound(w)
		return
	}

	project, err := h.store.GetProjectByID(id)
	if err != nil {
		response.NotFound(w)
		return
	}

	if project.OwnerID != userID {
		response.Forbidden(w)
		return
	}

	var req struct {
		Name        string  `json:"name"`
		Description *string `json:"description"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		response.Error(w, http.StatusBadRequest, "invalid request body")
		return
	}

	if req.Name == "" {
		req.Name = project.Name
	}

	updated, err := h.store.UpdateProject(id, req.Name, req.Description)
	if err != nil {
		slog.Error("update project error", "error", err)
		response.InternalError(w)
		return
	}

	response.JSON(w, http.StatusOK, updated)
}

func (h *ProjectHandler) Delete(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)

	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		response.NotFound(w)
		return
	}

	project, err := h.store.GetProjectByID(id)
	if err != nil {
		response.NotFound(w)
		return
	}

	if project.OwnerID != userID {
		response.Forbidden(w)
		return
	}

	if err := h.store.DeleteProject(id); err != nil {
		slog.Error("delete project error", "error", err)
		response.InternalError(w)
		return
	}

	w.WriteHeader(http.StatusNoContent)
}

func (h *ProjectHandler) Stats(w http.ResponseWriter, r *http.Request) {
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		response.NotFound(w)
		return
	}

	if _, err := h.store.GetProjectByID(id); err != nil {
		response.NotFound(w)
		return
	}

	stats, err := h.store.GetProjectStats(id)
	if err != nil {
		slog.Error("stats error", "error", err)
		response.InternalError(w)
		return
	}

	response.JSON(w, http.StatusOK, stats)
}
