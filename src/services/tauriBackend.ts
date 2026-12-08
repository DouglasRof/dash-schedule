import { invoke } from "@tauri-apps/api/core";
import type { Backend } from "./backend";

export const tauriBackend: Backend = {
  appInfo: () => invoke("app_info"),

  listProjects: () => invoke("list_projects"),
  createProject: (input) => invoke("create_project", { input }),
  updateProject: (id, input) => invoke("update_project", { id, input }),
  deleteProject: (id) => invoke("delete_project", { id }),

  listTags: () => invoke("list_tags"),
  createTag: (input) => invoke("create_tag", { input }),
  deleteTag: (id) => invoke("delete_tag", { id }),

  listTasks: () => invoke("list_tasks"),
  createTask: (input) => invoke("create_task", { input }),
  updateTask: (id, input) => invoke("update_task", { id, input }),
  setTaskCompleted: (id, completed) => invoke("set_task_completed", { id, completed }),
  deleteTask: (id) => invoke("delete_task", { id }),

  addChecklistItem: (taskId, title) => invoke("add_checklist_item", { taskId, title }),
  updateChecklistItem: (id, patch) => invoke("update_checklist_item", { id, patch }),
  deleteChecklistItem: (id) => invoke("delete_checklist_item", { id }),
};
