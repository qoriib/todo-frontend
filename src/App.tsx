import { useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactElement } from "react";
import { Link, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import "./App.css";
import { useAuth } from "./AuthContext";
import { apiRequest, API_HOST } from "./api";

type Task = {
  id: number;
  title: string;
  description?: string;
  priority: "low" | "medium" | "high";
  dueDate?: string;
  completed: boolean;
  categoryId?: number;
  isPublic: boolean;
  attachmentPath?: string;
  attachmentName?: string;
};

type Category = {
  id: number;
  name: string;
};

type TaskFilters = {
  search: string;
  priority: string;
  categoryId: string;
  completed: string;
  dueBefore: string;
};

const ProtectedRoute = ({ children }: { children: ReactElement }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="loader">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
};

const AuthLayout = ({ children }: { children: ReactElement }) => (
  <div className="auth-layout">
    <div className="glass-panel">
      <h1 className="brand">FocusFlow</h1>
      {children}
    </div>
  </div>
);

const LoginPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await login(email, password);
      navigate("/");
    } catch (err: any) {
      setError(err.message || "Login failed");
    }
  };

  return (
    <AuthLayout>
      <form className="auth-form" onSubmit={submit}>
        <h2>Welcome back</h2>
        <label>Email</label>
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          type="email"
          required
        />
        <label>Password</label>
        <input
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          type="password"
          required
        />
        {error && <p className="error">{error}</p>}
        <button type="submit">Login</button>
        <p className="meta">
          No account? <Link to="/register">Register</Link>
        </p>
      </form>
    </AuthLayout>
  );
};

const RegisterPage = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await register(name, email, password);
      navigate("/");
    } catch (err: any) {
      setError(err.message || "Registration failed");
    }
  };

  return (
    <AuthLayout>
      <form className="auth-form" onSubmit={submit}>
        <h2>Create your space</h2>
        <label>Name</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <label>Email</label>
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          type="email"
          required
        />
        <label>Password (min 8 chars)</label>
        <input
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          type="password"
          required
        />
        {error && <p className="error">{error}</p>}
        <button type="submit">Create account</button>
        <p className="meta">
          Already have one? <Link to="/login">Login</Link>
        </p>
      </form>
    </AuthLayout>
  );
};

const Dashboard = () => {
  const { logout } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [filters, setFilters] = useState<TaskFilters>({
    search: "",
    priority: "",
    categoryId: "",
    completed: "",
    dueBefore: "",
  });
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    title: "",
    description: "",
    priority: "medium",
    dueDate: "",
    categoryId: "",
    isPublic: true,
  });
  const [file, setFile] = useState<File | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [categoryName, setCategoryName] = useState("");

  const pageCount = useMemo(() => Math.ceil(total / 10), [total]);

  const loadTasks = async () => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({
      page: String(page),
      limit: "10",
    });
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== "") params.set(key, value);
    });
    try {
      const data = await apiRequest(`/tasks?${params.toString()}`);
      setTasks(data.items);
      setTotal(data.total);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadCategories = async () => {
    try {
      const data = await apiRequest("/categories");
      setCategories(data);
    } catch (err: any) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  useEffect(() => {
    loadTasks();
  }, [page, filters]);

  const submitTask = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    const fd = new FormData();
    fd.append("title", form.title);
    if (form.description) fd.append("description", form.description);
    if (form.priority) fd.append("priority", form.priority);
    if (form.dueDate) fd.append("dueDate", form.dueDate);
    if (form.categoryId) fd.append("categoryId", form.categoryId);
    fd.append("isPublic", String(form.isPublic));
    if (file) fd.append("file", file);
    try {
      if (editingId) {
        await apiRequest(`/tasks/${editingId}`, {
          method: "PATCH",
          body: fd,
        });
      } else {
        await apiRequest("/tasks", { method: "POST", body: fd });
      }
      setForm({
        title: "",
        description: "",
        priority: "medium",
        dueDate: "",
        categoryId: "",
        isPublic: true,
      });
      setFile(null);
      setEditingId(null);
      loadTasks();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const toggleComplete = async (task: Task) => {
    try {
      await apiRequest(`/tasks/${task.id}/complete`, {
        method: "PATCH",
        body: JSON.stringify({ completed: !task.completed }),
      });
      loadTasks();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const startEdit = (task: Task) => {
    setEditingId(task.id);
    setForm({
      title: task.title,
      description: task.description ?? "",
      priority: task.priority,
      dueDate: task.dueDate ? task.dueDate.slice(0, 10) : "",
      categoryId: task.categoryId ? String(task.categoryId) : "",
      isPublic: task.isPublic,
    });
  };

  const deleteTask = async (taskId: number) => {
    try {
      await apiRequest(`/tasks/${taskId}`, { method: "DELETE" });
      loadTasks();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const createCategory = async () => {
    if (!categoryName.trim()) return;
    try {
      const newCat = await apiRequest("/categories", {
        method: "POST",
        body: JSON.stringify({ name: categoryName }),
      });
      setCategories((prev) => [...prev, newCat]);
      setCategoryName("");
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <h1 className="brand">FocusFlow</h1>
          <p className="muted">
            Private todos with public sharing, uploads, and reminders.
          </p>
        </div>
        <div className="top-actions">
          <Link className="ghost" to="/public">
            Explore public boards
          </Link>
          <button onClick={logout}>Logout</button>
        </div>
      </header>

      <section className="stack">
        <div className="card wide">
          <div className="card-header">
            <div>
              <p className="eyebrow">
                {editingId ? "Update Task" : "Create Task"}
              </p>
              <h3>Capture work and files</h3>
            </div>
            {editingId && (
              <button onClick={() => setEditingId(null)}>Cancel edit</button>
            )}
          </div>
          <form className="task-form" onSubmit={submitTask}>
            <label>Title</label>
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
              placeholder="Draft presentation"
            />
            <label>Description</label>
            <textarea
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              placeholder="Context, links, checklists…"
            />
            <div className="form-row">
              <div>
                <label>Priority</label>
                <select
                  value={form.priority}
                  onChange={(e) =>
                    setForm({ ...form, priority: e.target.value })
                  }
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
              <div>
                <label>Due date</label>
                <input
                  type="date"
                  value={form.dueDate}
                  onChange={(e) =>
                    setForm({ ...form, dueDate: e.target.value })
                  }
                />
              </div>
              <div>
                <label>Category</label>
                <select
                  value={form.categoryId}
                  onChange={(e) =>
                    setForm({ ...form, categoryId: e.target.value })
                  }
                >
                  <option value="">None</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="form-row form-row-top">
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={form.isPublic}
                  onChange={(e) =>
                    setForm({ ...form, isPublic: e.target.checked })
                  }
                />
                Make this task public
              </label>
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </div>
            {error && <p className="error">{error}</p>}
            <button type="submit">
              {editingId ? "Save changes" : "Create task"}
            </button>
          </form>
        </div>

        <div className="card wide">
          <div className="card-header">
            <div>
              <p className="eyebrow">Filters</p>
              <h3>Search & paginate</h3>
            </div>
            {error && <div className="error-banner">{error}</div>}
            <div className="filters">
              <input
                placeholder="Search title"
                value={filters.search}
                onChange={(e) =>
                  setFilters({ ...filters, search: e.target.value })
                }
              />
              <select
                value={filters.priority}
                onChange={(e) =>
                  setFilters({ ...filters, priority: e.target.value })
                }
              >
                <option value="">Priority</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
              <select
                value={filters.completed}
                onChange={(e) =>
                  setFilters({ ...filters, completed: e.target.value })
                }
              >
                <option value="">Status</option>
                <option value="true">Done</option>
                <option value="false">Open</option>
              </select>
              <input
                type="date"
                value={filters.dueBefore}
                onChange={(e) =>
                  setFilters({ ...filters, dueBefore: e.target.value })
                }
              />
            </div>
            <div className="filters">
              <select
                value={filters.categoryId}
                onChange={(e) =>
                  setFilters({ ...filters, categoryId: e.target.value })
                }
              >
                <option value="">All categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <button onClick={() => setPage(1)}>Apply</button>
            </div>
            <div className="category-inline">
              <input
                placeholder="New category"
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
              />
              <button type="button" onClick={createCategory}>
                Add
              </button>
            </div>
          </div>
          <div className="list">
            {loading ? (
              <p className="muted">Loading tasks…</p>
            ) : tasks.length === 0 ? (
              <p className="muted">No tasks match your filters.</p>
            ) : (
              tasks.map((task) => (
                <article key={task.id} className="task-row">
                  <div>
                    <p className="eyebrow">
                      {task.priority.toUpperCase()} •{" "}
                      {task.isPublic ? "Public" : "Private"}
                    </p>
                    <h4 className={task.completed ? "strike" : ""}>
                      {task.title}
                    </h4>
                    {task.description && (
                      <p className="muted">{task.description}</p>
                    )}
                    <div className="meta-row">
                      {task.dueDate && (
                        <span>Due {task.dueDate.slice(0, 10)}</span>
                      )}
                      {task.attachmentPath && (
                        <a
                          className="chip"
                          href={`${API_HOST}/${task.attachmentPath}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {task.attachmentName || "Attachment"}
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="task-actions">
                    <button onClick={() => toggleComplete(task)}>
                      {task.completed ? "Mark open" : "Mark done"}
                    </button>
                    <button onClick={() => startEdit(task)}>Edit</button>
                    <button
                      className="danger"
                      onClick={() => deleteTask(task.id)}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
          <div className="pagination">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Prev
            </button>
            <span>
              Page {page} / {pageCount || 1}
            </span>
            <button
              disabled={page >= pageCount}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

const PublicBoard = () => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [users, setUsers] = useState<
    { id: number; name: string; email: string }[]
  >([]);
  const [search, setSearch] = useState("");
  const [publicError, setPublicError] = useState("");

  const loadPublicTasks = async (userId?: number) => {
    try {
      setPublicError("");
      const path = userId ? `/tasks/public/by-user/${userId}` : "/tasks/public";
      const data = await apiRequest(path);
      setTasks(data.items);
    } catch (err: any) {
      setPublicError(err.message);
    }
  };

  const loadUsers = async (query?: string) => {
    try {
      setPublicError("");
      const params = query ? `?search=${encodeURIComponent(query)}` : "";
      const data = await apiRequest(`/users${params}`);
      setUsers(data.items);
    } catch (err: any) {
      setPublicError(err.message);
    }
  };

  useEffect(() => {
    loadPublicTasks();
    loadUsers();
  }, []);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <h1 className="brand">Public Boards</h1>
          <p className="muted">Browse other users and their shared todos.</p>
        </div>
        <Link to="/" className="ghost">
          Back to dashboard
        </Link>
      </header>
      <div className="grid">
        <div className="card">
          <div className="card-header">
            <div>
              <p className="eyebrow">People</p>
              <h3>Browse users</h3>
            </div>
            {publicError && <div className="error-banner">{publicError}</div>}
            <div className="filters filters-nowrap">
              <input
                placeholder="Search name or email"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <button onClick={() => loadUsers(search)}>Search</button>
            </div>
          </div>
          <div className="list">
            {users.map((u) => (
              <div key={u.id} className="task-row">
                <div>
                  <h4>{u.name || "User"}</h4>
                  <p className="muted">{u.email}</p>
                </div>
                <button onClick={() => loadPublicTasks(u.id)}>
                  View tasks
                </button>
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <div className="card-header">
            <div>
              <p className="eyebrow">Public tasks</p>
              <h3>Read-only feed</h3>
            </div>
            <button onClick={() => loadPublicTasks()}>Show all</button>
          </div>
          <div className="list">
            {tasks.length === 0 ? (
              <p className="muted">No public tasks available.</p>
            ) : (
              tasks.map((task) => (
                <article key={task.id} className="task-row">
                  <div>
                    <p className="eyebrow">{task.priority.toUpperCase()}</p>
                    <h4 className={task.completed ? "strike" : ""}>
                      {task.title}
                    </h4>
                    {task.description && (
                      <p className="muted">{task.description}</p>
                    )}
                    <div className="meta-row">
                      {task.dueDate && (
                        <span>Due {task.dueDate.slice(0, 10)}</span>
                      )}
                      {task.attachmentPath && (
                        <a
                          className="chip"
                          href={`${API_HOST}/${task.attachmentPath}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {task.attachmentName || "Attachment"}
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route
        path="/public"
        element={
          <ProtectedRoute>
            <PublicBoard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}

export default App;
