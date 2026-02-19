const STORAGE_KEY = "kanbanBoardData";

const defaultColumns = [
  { id: "todo", title: "To Do" },
  { id: "inprogress", title: "In Progress" },
  { id: "done", title: "Done" },
];

const state = {
  columns: [],
  tasks: [],
  activeColumn: null,
  editingTaskId: null,
  searchTerm: "",
  theme: "light",
};

const board = document.getElementById("board");
const taskModal = document.getElementById("taskModal");
const taskForm = document.getElementById("taskForm");
const modalTitle = document.getElementById("modalTitle");
const taskTitleInput = document.getElementById("taskTitle");
const taskDescriptionInput = document.getElementById("taskDescription");
const taskDueInput = document.getElementById("taskDue");
const taskPriorityInput = document.getElementById("taskPriority");
const themeToggle = document.getElementById("themeToggle");
const searchInput = document.getElementById("searchInput");
const addColumnBtn = document.getElementById("addColumnBtn");
const columnCreator = document.getElementById("columnCreator");
const closeModalBtn = document.getElementById("closeModal");
const cancelModalBtn = document.getElementById("cancelModal");

function saveToLocalStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function loadFromLocalStorage() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    const parsed = JSON.parse(stored);
    state.columns = parsed.columns || [];
    state.tasks = parsed.tasks || [];
    state.searchTerm = parsed.searchTerm || "";
    state.theme = parsed.theme === "dark" ? "dark" : "light";
    state.activeColumn = null;
    state.editingTaskId = null;
  } else {
    state.columns = [...defaultColumns];
    state.tasks = [];
  }
}

function createTask(data) {
  return {
    id: crypto.randomUUID(),
    title: data.title.trim(),
    description: data.description.trim(),
    due: data.due || "",
    priority: data.priority || "medium",
    columnId: data.columnId,
    createdAt: Date.now(),
  };
}

function getTaskById(taskId) {
  return state.tasks.find((task) => task.id === taskId);
}

function updateCounters() {
  state.columns.forEach((column) => {
    const counter = document.querySelector(`[data-counter="${column.id}"]`);
    if (!counter) return;
    const count = state.tasks.filter((task) => task.columnId === column.id).length;
    counter.textContent = count;
  });
}

function clearBoard() {
  document.querySelectorAll(".task-list").forEach((list) => {
    list.innerHTML = "";
  });
}

function renderTasks() {
  clearBoard();

  const term = state.searchTerm.toLowerCase();

  state.tasks.forEach((task) => {
    const matchesSearch = [task.title, task.description, task.due]
      .join(" ")
      .toLowerCase()
      .includes(term);

    if (term && !matchesSearch) {
      return;
    }

    const list = document.querySelector(`[data-list="${task.columnId}"]`);
    if (!list) return;

    const card = document.createElement("article");
    card.className = "task-card";
    card.setAttribute("draggable", "true");
    card.dataset.taskId = task.id;

    card.innerHTML = `
      <h3 class="task-title">${escapeHtml(task.title)}</h3>
      ${task.description ? `<p>${escapeHtml(task.description)}</p>` : ""}
      <div class="task-meta">
        <span>${task.due ? `Due ${formatDate(task.due)}` : "No due date"}</span>
        <span class="priority ${task.priority}">${capitalize(task.priority)}</span>
      </div>
      <div class="task-actions">
        <button data-action="edit" type="button">Edit</button>
        <button data-action="delete" type="button">Delete</button>
      </div>
    `;

    list.appendChild(card);
  });

  updateCounters();
}

function renderColumns() {
  const existingColumns = Array.from(board.querySelectorAll(".column"));
  existingColumns.forEach((column) => column.remove());

  state.columns.forEach((column) => {
    const section = document.createElement("section");
    section.className = "column";
    section.dataset.column = column.id;

    section.innerHTML = `
      <header class="column-header">
        <div>
          <h2>${escapeHtml(column.title)}</h2>
          <span class="counter" data-counter="${column.id}">0</span>
        </div>
        <button class="add-task" data-add="${column.id}" type="button">Add Task</button>
      </header>
      <div class="task-list" data-list="${column.id}"></div>
    `;

    board.appendChild(section);
  });

  board.appendChild(columnCreator);
}

function openModal(columnId, taskId = null) {
  state.activeColumn = columnId;
  state.editingTaskId = taskId;

  if (taskId) {
    const task = getTaskById(taskId);
    modalTitle.textContent = "Edit Task";
    taskTitleInput.value = task.title;
    taskDescriptionInput.value = task.description;
    taskDueInput.value = task.due;
    taskPriorityInput.value = task.priority;
  } else {
    modalTitle.textContent = "Add Task";
    taskForm.reset();
    taskPriorityInput.value = "medium";
  }

  taskModal.showModal();
  taskTitleInput.focus();
}

function closeModal() {
  taskModal.close();
  taskForm.reset();
  state.activeColumn = null;
  state.editingTaskId = null;
}

function handleFormSubmit(event) {
  event.preventDefault();

  const title = taskTitleInput.value.trim();
  if (!title) {
    taskTitleInput.focus();
    return;
  }

  const data = {
    title,
    description: taskDescriptionInput.value || "",
    due: taskDueInput.value,
    priority: taskPriorityInput.value,
    columnId: state.activeColumn,
  };

  if (state.editingTaskId) {
    const task = getTaskById(state.editingTaskId);
    task.title = data.title;
    task.description = data.description;
    task.due = data.due;
    task.priority = data.priority;
  } else {
    state.tasks.push(createTask(data));
  }

  saveToLocalStorage();
  renderTasks();
  closeModal();
}

function handleBoardClick(event) {
  const addButton = event.target.closest(".add-task");
  if (addButton) {
    openModal(addButton.dataset.add);
    return;
  }

  const actionButton = event.target.closest("[data-action]");
  if (!actionButton) return;

  const card = event.target.closest(".task-card");
  if (!card) return;

  const taskId = card.dataset.taskId;

  if (actionButton.dataset.action === "edit") {
    openModal(getTaskById(taskId).columnId, taskId);
    return;
  }

  if (actionButton.dataset.action === "delete") {
    const task = getTaskById(taskId);
    const confirmed = window.confirm(`Delete "${task.title}"?`);
    if (!confirmed) return;

    state.tasks = state.tasks.filter((item) => item.id !== taskId);
    saveToLocalStorage();
    renderTasks();
  }
}

function handleDragStart(event) {
  const card = event.target.closest(".task-card");
  if (!card) return;
  event.dataTransfer.setData("text/plain", card.dataset.taskId);
  event.dataTransfer.effectAllowed = "move";
}

function handleDragOver(event) {
  event.preventDefault();
  const column = event.target.closest(".column");
  if (!column) return;
  column.classList.add("drag-over");
}

function handleDragLeave(event) {
  const column = event.target.closest(".column");
  if (!column) return;
  column.classList.remove("drag-over");
}

function handleDrop(event) {
  event.preventDefault();
  const column = event.target.closest(".column");
  if (!column) return;

  const taskId = event.dataTransfer.getData("text/plain");
  const task = getTaskById(taskId);
  if (!task) return;

  task.columnId = column.dataset.column;
  clearDragOver();
  saveToLocalStorage();
  renderTasks();
}

function handleDragEnd(event) {
  clearDragOver();
}

function handleThemeToggle() {
  const isDark = document.documentElement.dataset.theme === "dark";
  if (isDark) {
    document.documentElement.removeAttribute("data-theme");
    themeToggle.setAttribute("aria-pressed", "false");
    state.theme = "light";
  } else {
    document.documentElement.dataset.theme = "dark";
    themeToggle.setAttribute("aria-pressed", "true");
    state.theme = "dark";
  }
  saveToLocalStorage();
}

function handleSearch(event) {
  state.searchTerm = event.target.value;
  saveToLocalStorage();
  renderTasks();
}

function addNewColumn() {
  const title = window.prompt("Column name?");
  if (!title) return;
  const trimmed = title.trim();
  if (!trimmed) return;

  const columnId = `col-${crypto.randomUUID()}`;
  state.columns.push({ id: columnId, title: trimmed });
  saveToLocalStorage();
  renderColumns();
  renderTasks();
}

function clearDragOver() {
  document.querySelectorAll(".column.drag-over").forEach((column) => {
    column.classList.remove("drag-over");
  });
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value;
  return div.innerHTML;
}

function formatDate(value) {
  const date = new Date(value + "T00:00:00");
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function hydrateTheme() {
  if (state.theme === "dark") {
    document.documentElement.dataset.theme = "dark";
    themeToggle.setAttribute("aria-pressed", "true");
  }
}

function init() {
  loadFromLocalStorage();
  hydrateTheme();
  renderColumns();
  renderTasks();

  board.addEventListener("click", handleBoardClick);
  board.addEventListener("dragstart", handleDragStart);
  board.addEventListener("dragover", handleDragOver);
  board.addEventListener("dragleave", handleDragLeave);
  board.addEventListener("drop", handleDrop);
  board.addEventListener("dragend", handleDragEnd);
  taskForm.addEventListener("submit", handleFormSubmit);
  closeModalBtn.addEventListener("click", closeModal);
  cancelModalBtn.addEventListener("click", closeModal);
  themeToggle.addEventListener("click", handleThemeToggle);
  searchInput.addEventListener("input", handleSearch);
  addColumnBtn.addEventListener("click", addNewColumn);

  if (state.searchTerm) {
    searchInput.value = state.searchTerm;
  }
}

init();
