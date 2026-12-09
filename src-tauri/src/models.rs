//! Tipos compartilhados com o frontend (serializados em camelCase).

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    pub id: i64,
    pub name: String,
    pub color: String,
    pub archived: bool,
    pub created_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectInput {
    pub name: String,
    pub color: Option<String>,
    #[serde(default)]
    pub archived: bool,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ChecklistItem {
    pub id: i64,
    pub task_id: i64,
    pub title: String,
    pub done: bool,
    pub position: i64,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChecklistItemPatch {
    pub title: Option<String>,
    pub done: Option<bool>,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Task {
    pub id: i64,
    pub project_id: Option<i64>,
    pub title: String,
    pub description: String,
    /// 0 = nenhuma, 1 = baixa, 2 = média, 3 = alta
    pub priority: u8,
    /// Data no formato `YYYY-MM-DD`
    pub due_date: Option<String>,
    pub completed_at: Option<String>,
    pub created_at: String,
    pub updated_at: String,
    pub checklist: Vec<ChecklistItem>,
    pub tag_ids: Vec<i64>,
    /// Rotina que gerou esta tarefa (uma por dia), se houver
    pub routine_id: Option<i64>,
}

/// Dados editáveis de uma tarefa (usado para criar e para atualizar).
#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskInput {
    pub title: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub priority: u8,
    pub due_date: Option<String>,
    pub project_id: Option<i64>,
    #[serde(default)]
    pub tag_ids: Vec<i64>,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Tag {
    pub id: i64,
    pub name: String,
    pub color: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TagInput {
    pub name: String,
    pub color: Option<String>,
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Routine {
    pub id: i64,
    pub title: String,
    pub description: String,
    pub priority: u8,
    pub project_id: Option<i64>,
    /// Bits dos dias da semana: 1 = segunda … 64 = domingo
    pub weekdays: u8,
    pub active: bool,
    pub created_at: String,
    pub tag_ids: Vec<i64>,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RoutineInput {
    pub title: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub priority: u8,
    pub project_id: Option<i64>,
    pub weekdays: u8,
    #[serde(default)]
    pub tag_ids: Vec<i64>,
}

// ---- Importação em lote (Fase 4) ----
// Projetos e tags vêm por nome: os que não existem são criados.

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportChecklistItem {
    pub title: String,
    #[serde(default)]
    pub done: bool,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportTask {
    pub title: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub priority: u8,
    pub due_date: Option<String>,
    pub project: Option<String>,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub completed: bool,
    /// ISO 8601; se a tarefa está concluída e isto falta, usa o momento da importação
    pub completed_at: Option<String>,
    #[serde(default)]
    pub checklist: Vec<ImportChecklistItem>,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportRoutine {
    pub title: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub priority: u8,
    pub project: Option<String>,
    pub weekdays: u8,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default = "default_true")]
    pub active: bool,
}

fn default_true() -> bool {
    true
}

/// Projeto ou tag com cor (backup). Só é criado se ainda não existir um com o mesmo nome.
#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportNamed {
    pub name: String,
    pub color: Option<String>,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportPayload {
    #[serde(default)]
    pub projects: Vec<ImportNamed>,
    #[serde(default)]
    pub tags: Vec<ImportNamed>,
    #[serde(default)]
    pub tasks: Vec<ImportTask>,
    #[serde(default)]
    pub routines: Vec<ImportRoutine>,
}

#[derive(Debug, Clone, Default, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ImportResult {
    pub tasks: usize,
    pub routines: usize,
    pub projects: usize,
    pub tags: usize,
}

// ---- Saúde (Fase 5) ----

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct HealthHabit {
    pub id: i64,
    pub name: String,
    /// "water", "medicine" ou "other"
    pub kind: String,
    pub dose: String,
    /// Horários "HH:MM" em ordem
    pub times: Vec<String>,
    pub weekdays: u8,
    pub active: bool,
    pub created_at: String,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HealthHabitInput {
    pub name: String,
    pub kind: String,
    #[serde(default)]
    pub dose: String,
    pub times: Vec<String>,
    pub weekdays: u8,
}

/// Um horário marcado como feito.
#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct HealthDose {
    pub id: i64,
    pub habit_id: i64,
    pub date: String,
    pub time: String,
    pub taken_at: String,
}
