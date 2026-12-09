//! Importação em lote: tudo numa transação (ou entra tudo, ou nada).

use std::collections::HashMap;

use rusqlite::{Connection, OptionalExtension, params};

use super::{routines, tasks};
use crate::error::{Error, Result};
use crate::models::{ImportPayload, ImportResult, RoutineInput, TaskInput};

/// Mesma paleta dos projetos criados pela interface.
const PROJECT_COLORS: &[&str] = &[
    "#6366f1", "#10b981", "#f59e0b", "#ef4444", "#0ea5e9", "#a855f7", "#ec4899", "#64748b",
];

/// Encontra (ignorando maiúsculas) ou cria projetos e tags pelo nome.
struct NameResolver<'c> {
    conn: &'c Connection,
    projects: HashMap<String, i64>,
    tags: HashMap<String, i64>,
    created: ImportResult,
}

impl<'c> NameResolver<'c> {
    fn new(conn: &'c Connection) -> Self {
        Self {
            conn,
            projects: HashMap::new(),
            tags: HashMap::new(),
            created: ImportResult::default(),
        }
    }

    fn project(&mut self, name: Option<&str>) -> Result<Option<i64>> {
        self.project_colored(name, None)
    }

    fn project_colored(&mut self, name: Option<&str>, color: Option<&str>) -> Result<Option<i64>> {
        let Some(name) = name.map(str::trim).filter(|n| !n.is_empty()) else {
            return Ok(None);
        };
        let key = name.to_lowercase();
        if let Some(id) = self.projects.get(&key) {
            return Ok(Some(*id));
        }
        let existing: Option<i64> = self
            .conn
            .query_row(
                "SELECT id FROM projects WHERE name = ?1 COLLATE NOCASE ORDER BY id LIMIT 1",
                [name],
                |r| r.get(0),
            )
            .optional()?;
        let id = match existing {
            Some(id) => id,
            None => {
                let count: i64 = self
                    .conn
                    .query_row("SELECT COUNT(*) FROM projects", [], |r| r.get(0))?;
                let color = color.unwrap_or(PROJECT_COLORS[count as usize % PROJECT_COLORS.len()]);
                self.conn.execute(
                    "INSERT INTO projects (name, color) VALUES (?1, ?2)",
                    params![name, color],
                )?;
                self.created.projects += 1;
                self.conn.last_insert_rowid()
            }
        };
        self.projects.insert(key, id);
        Ok(Some(id))
    }

    fn tags(&mut self, names: &[String]) -> Result<Vec<i64>> {
        let named: Vec<(&str, Option<&str>)> = names.iter().map(|n| (n.as_str(), None)).collect();
        self.tags_colored(&named)
    }

    fn tags_colored(&mut self, names: &[(&str, Option<&str>)]) -> Result<Vec<i64>> {
        let mut ids = Vec::new();
        for &(name, color) in names {
            let name = name.trim().trim_start_matches('#').trim();
            if name.is_empty() {
                continue;
            }
            let key = name.to_lowercase();
            let id = match self.tags.get(&key) {
                Some(id) => *id,
                None => {
                    let existing: Option<i64> = self
                        .conn
                        .query_row(
                            "SELECT id FROM tags WHERE name = ?1 COLLATE NOCASE",
                            [name],
                            |r| r.get(0),
                        )
                        .optional()?;
                    let id = match existing {
                        Some(id) => id,
                        None => {
                            self.conn.execute(
                                "INSERT INTO tags (name, color) VALUES (?1, COALESCE(?2, '#64748b'))",
                                params![name, color],
                            )?;
                            self.created.tags += 1;
                            self.conn.last_insert_rowid()
                        }
                    };
                    self.tags.insert(key, id);
                    id
                }
            };
            ids.push(id);
        }
        Ok(ids)
    }
}

pub fn import(conn: &Connection, payload: &ImportPayload, today: &str) -> Result<ImportResult> {
    routines::weekday_bit(today)?;
    let tx = conn.unchecked_transaction()?;
    let mut names = NameResolver::new(&tx);
    let mut imported_tasks = 0;
    let mut imported_routines = 0;

    for project in &payload.projects {
        names.project_colored(Some(&project.name), project.color.as_deref())?;
    }
    let colored_tags: Vec<(&str, Option<&str>)> = payload
        .tags
        .iter()
        .map(|t| (t.name.as_str(), t.color.as_deref()))
        .collect();
    names.tags_colored(&colored_tags)?;

    for (index, item) in payload.tasks.iter().enumerate() {
        let line = |e: Error| match e {
            Error::Validation(msg) => Error::Validation(format!("item {}: {msg}", index + 1)),
            other => other,
        };
        let input = tasks::validate(&TaskInput {
            title: item.title.clone(),
            description: item.description.clone(),
            priority: item.priority,
            due_date: item.due_date.clone(),
            project_id: names.project(item.project.as_deref())?,
            tag_ids: names.tags(&item.tags)?,
        })
        .map_err(line)?;

        let completed_at = item.completed.then(|| item.completed_at.clone());
        tx.execute(
            "INSERT INTO tasks (project_id, title, description, priority, due_date, completed_at)
             VALUES (?1, ?2, ?3, ?4, ?5,
                     CASE WHEN ?6 THEN COALESCE(?7, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) END)",
            params![
                input.project_id,
                input.title,
                input.description,
                input.priority,
                input.due_date,
                completed_at.is_some(),
                completed_at.flatten()
            ],
        )?;
        let task_id = tx.last_insert_rowid();
        tasks::set_tags(&tx, task_id, &input.tag_ids)?;

        for (position, entry) in item.checklist.iter().enumerate() {
            let title = entry.title.trim();
            if title.is_empty() {
                continue;
            }
            tx.execute(
                "INSERT INTO checklist_items (task_id, title, done, position) VALUES (?1, ?2, ?3, ?4)",
                params![task_id, title, entry.done, position as i64],
            )?;
        }
        imported_tasks += 1;
    }

    for (index, item) in payload.routines.iter().enumerate() {
        let input = RoutineInput {
            title: item.title.clone(),
            description: item.description.clone(),
            priority: item.priority,
            project_id: names.project(item.project.as_deref())?,
            weekdays: item.weekdays,
            tag_ids: names.tags(&item.tags)?,
        };
        routines::insert(&tx, &input, item.active).map_err(|e| match e {
            Error::Validation(msg) => Error::Validation(format!("rotina {}: {msg}", index + 1)),
            other => other,
        })?;
        imported_routines += 1;
    }

    let result = ImportResult {
        tasks: imported_tasks,
        routines: imported_routines,
        ..names.created
    };
    routines::materialize(&tx, today)?;
    tx.commit()?;
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::{open_in_memory, projects, tags};
    use crate::models::{ImportChecklistItem, ImportRoutine, ImportTask, ProjectInput, TagInput};

    const TODAY: &str = "2026-12-08"; // terça

    fn task(title: &str) -> ImportTask {
        ImportTask {
            title: title.into(),
            ..Default::default()
        }
    }

    #[test]
    fn importa_tarefas_criando_projetos_e_tags_que_faltam() {
        let conn = open_in_memory().unwrap();
        projects::create(
            &conn,
            &ProjectInput {
                name: "Casa".into(),
                color: None,
                archived: false,
            },
        )
        .unwrap();
        tags::create(
            &conn,
            &TagInput {
                name: "urgente".into(),
                color: None,
            },
        )
        .unwrap();

        let result = import(
            &conn,
            &ImportPayload {
                tasks: vec![
                    ImportTask {
                        project: Some("casa".into()), // já existe (maiúsculas diferentes)
                        tags: vec!["#URGENTE".into(), "nova".into()],
                        priority: 3,
                        due_date: Some("2026-12-10".into()),
                        checklist: vec![
                            ImportChecklistItem {
                                title: "a".into(),
                                done: true,
                            },
                            ImportChecklistItem {
                                title: " ".into(),
                                done: false,
                            },
                        ],
                        ..task("Pagar contas")
                    },
                    ImportTask {
                        project: Some("Trabalho".into()),
                        tags: vec!["nova".into()],
                        completed: true,
                        completed_at: Some("2026-12-01T10:00:00Z".into()),
                        ..task("Relatório")
                    },
                ],
                ..Default::default()
            },
            TODAY,
        )
        .unwrap();

        assert_eq!(
            result,
            ImportResult {
                tasks: 2,
                routines: 0,
                projects: 1,
                tags: 1
            }
        );
        let all = tasks::list(&conn).unwrap();
        assert_eq!(all[0].tag_ids.len(), 2);
        assert_eq!(all[0].checklist.len(), 1);
        assert!(all[0].checklist[0].done);
        assert_eq!(all[1].completed_at.as_deref(), Some("2026-12-01T10:00:00Z"));
        assert_eq!(projects::list(&conn).unwrap().len(), 2);
    }

    #[test]
    fn importa_rotinas_e_gera_a_tarefa_de_hoje() {
        let conn = open_in_memory().unwrap();
        let result = import(
            &conn,
            &ImportPayload {
                routines: vec![
                    ImportRoutine {
                        title: "Água".into(),
                        weekdays: 127,
                        active: true,
                        ..Default::default()
                    },
                    ImportRoutine {
                        title: "Pausada".into(),
                        weekdays: 127,
                        active: false,
                        ..Default::default()
                    },
                ],
                ..Default::default()
            },
            TODAY,
        )
        .unwrap();
        assert_eq!(result.routines, 2);
        let all = tasks::list(&conn).unwrap();
        assert_eq!(all.len(), 1);
        assert_eq!(all[0].title, "Água");
    }

    #[test]
    fn backup_restaura_cores_sem_duplicar_existentes() {
        let conn = open_in_memory().unwrap();
        tags::create(
            &conn,
            &TagInput {
                name: "casa".into(),
                color: Some("#111111".into()),
            },
        )
        .unwrap();
        let named = |name: &str, color: &str| crate::models::ImportNamed {
            name: name.into(),
            color: Some(color.into()),
        };
        let result = import(
            &conn,
            &ImportPayload {
                projects: vec![named("Estudos", "#ec4899")],
                tags: vec![named("Casa", "#222222"), named("leitura", "#0ea5e9")],
                ..Default::default()
            },
            TODAY,
        )
        .unwrap();
        assert_eq!((result.projects, result.tags), (1, 1));
        assert_eq!(projects::list(&conn).unwrap()[0].color, "#ec4899");
        let all_tags = tags::list(&conn).unwrap();
        assert_eq!(all_tags[0].color, "#111111"); // existente: mantém a cor
        assert_eq!(all_tags[1].color, "#0ea5e9");
    }

    #[test]
    fn item_invalido_desfaz_tudo() {
        let conn = open_in_memory().unwrap();
        let err = import(
            &conn,
            &ImportPayload {
                tasks: vec![
                    ImportTask {
                        project: Some("Novo".into()),
                        ..task("ok")
                    },
                    ImportTask {
                        due_date: Some("31/02/2026".into()),
                        ..task("data ruim")
                    },
                ],
                ..Default::default()
            },
            TODAY,
        )
        .unwrap_err();
        assert!(err.to_string().contains("item 2"), "{err}");
        assert!(tasks::list(&conn).unwrap().is_empty());
        assert!(projects::list(&conn).unwrap().is_empty());
    }
}
