package handlers

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"github.com/taskflow/api/internal/middleware"
	"github.com/taskflow/api/internal/models"
	"github.com/taskflow/api/internal/response"
	"golang.org/x/crypto/bcrypt"
)

type AuthHandler struct {
	store     AuthStore
	jwtSecret string
}

type AuthStore interface {
	CreateUser(name, email, hashedPassword string) (*models.User, error)
	GetUserByEmail(email string) (*models.User, error)
}

func NewAuthHandler(store AuthStore, jwtSecret string) *AuthHandler {
	return &AuthHandler{store: store, jwtSecret: jwtSecret}
}

type registerRequest struct {
	Name     string `json:"name"`
	Email    string `json:"email"`
	Password string `json:"password"`
}

type loginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type authResponse struct {
	Token string       `json:"token"`
	User  *models.User `json:"user"`
}

func (h *AuthHandler) Register(w http.ResponseWriter, r *http.Request) {
	var req registerRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		response.Error(w, http.StatusBadRequest, "invalid request body")
		return
	}

	// Validate
	fields := map[string]string{}
	if req.Name == "" {
		fields["name"] = "is required"
	}
	if req.Email == "" {
		fields["email"] = "is required"
	}
	if len(req.Password) < 8 {
		fields["password"] = "must be at least 8 characters"
	}
	if len(fields) > 0 {
		response.ValidationError(w, fields)
		return
	}

	hashed, err := bcrypt.GenerateFromPassword([]byte(req.Password), 12)
	if err != nil {
		slog.Error("bcrypt error", "error", err)
		response.InternalError(w)
		return
	}

	user, err := h.store.CreateUser(req.Name, req.Email, string(hashed))
	if err != nil {
		// Check for duplicate email
		if isDuplicateKeyError(err) {
			response.ValidationError(w, map[string]string{"email": "already in use"})
			return
		}
		slog.Error("create user error", "error", err)
		response.InternalError(w)
		return
	}

	token, err := h.generateToken(user.ID, user.Email)
	if err != nil {
		response.InternalError(w)
		return
	}

	response.JSON(w, http.StatusCreated, authResponse{Token: token, User: user})
}

func (h *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
	var req loginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		response.Error(w, http.StatusBadRequest, "invalid request body")
		return
	}

	fields := map[string]string{}
	if req.Email == "" {
		fields["email"] = "is required"
	}
	if req.Password == "" {
		fields["password"] = "is required"
	}
	if len(fields) > 0 {
		response.ValidationError(w, fields)
		return
	}

	user, err := h.store.GetUserByEmail(req.Email)
	if err != nil {
		response.Unauthorized(w)
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(req.Password)); err != nil {
		response.Unauthorized(w)
		return
	}

	token, err := h.generateToken(user.ID, user.Email)
	if err != nil {
		response.InternalError(w)
		return
	}

	response.JSON(w, http.StatusOK, authResponse{Token: token, User: user})
}

func (h *AuthHandler) generateToken(userID uuid.UUID, email string) (string, error) {
	claims := middleware.Claims{
		UserID: userID.String(),
		Email:  email,
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(24 * time.Hour)),
			IssuedAt:  jwt.NewNumericDate(time.Now()),
		},
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString([]byte(h.jwtSecret))
}

func isDuplicateKeyError(err error) bool {
	if err == nil {
		return false
	}
	msg := err.Error()
	return strings.Contains(msg, "duplicate key") || strings.Contains(msg, "unique constraint")
}
