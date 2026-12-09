import { invoke } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { Backend } from "./backend";

const DATA_CHANGED = "data-changed";

interface DataChanged {
  source: string;
}

/** Executa um comando que altera dados e avisa as outras janelas. */
async function mutate<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const result = await invoke<T>(cmd, args);
  await emit<DataChanged>(DATA_CHANGED, { source: getCurrentWindow().label });
  return result;
}

export const tauriBackend: Backend = {
  appInfo: () => invoke("app_info"),

  listProjects: () => invoke("list_projects"),
  createProject: (input) => mutate("create_project", { input }),
  updateProject: (id, input) => mutate("update_project", { id, input }),
  deleteProject: (id) => mutate("delete_project", { id }),

  listTags: () => invoke("list_tags"),
  createTag: (input) => mutate("create_tag", { input }),
  deleteTag: (id) => mutate("delete_tag", { id }),

  listTasks: () => invoke("list_tasks"),
  createTask: (input) => mutate("create_task", { input }),
  updateTask: (id, input) => mutate("update_task", { id, input }),
  setTaskCompleted: (id, completed) => mutate("set_task_completed", { id, completed }),
  deleteTask: (id) => mutate("delete_task", { id }),

  listRoutines: () => invoke("list_routines"),
  createRoutine: (input, today) => mutate("create_routine", { input, today }),
  updateRoutine: (id, input, today) => mutate("update_routine", { id, input, today }),
  setRoutineActive: (id, active, today) => mutate("set_routine_active", { id, active, today }),
  deleteRoutine: (id) => mutate("delete_routine", { id }),
  materializeRoutines: async (today) => {
    const created = await invoke<number>("materialize_routines", { today });
    if (created > 0) await emit<DataChanged>(DATA_CHANGED, { source: getCurrentWindow().label });
    return created;
  },

  importData: (payload, today) => mutate("import_data", { payload, today }),

  addChecklistItem: (taskId, title) => mutate("add_checklist_item", { taskId, title }),
  updateChecklistItem: (id, patch) => mutate("update_checklist_item", { id, patch }),
  deleteChecklistItem: (id) => mutate("delete_checklist_item", { id }),

  subscribe(onChange) {
    const self = getCurrentWindow().label;
    const unlisten = listen<DataChanged>(DATA_CHANGED, (event) => {
      if (event.payload.source !== self) onChange();
    });
    return () => void unlisten.then((fn) => fn());
  },
};
