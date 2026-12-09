use tauri::State;

use super::Db;
use crate::db::health;
use crate::error::Result;
use crate::models::{HealthDose, HealthHabit, HealthHabitInput};

#[tauri::command]
pub fn list_health_habits(db: State<Db>) -> Result<Vec<HealthHabit>> {
    health::list(&db.conn())
}

#[tauri::command]
pub fn create_health_habit(db: State<Db>, input: HealthHabitInput) -> Result<HealthHabit> {
    health::create(&db.conn(), &input)
}

#[tauri::command]
pub fn update_health_habit(db: State<Db>, id: i64, input: HealthHabitInput) -> Result<HealthHabit> {
    health::update(&db.conn(), id, &input)
}

#[tauri::command]
pub fn set_health_habit_active(db: State<Db>, id: i64, active: bool) -> Result<HealthHabit> {
    health::set_active(&db.conn(), id, active)
}

#[tauri::command]
pub fn delete_health_habit(db: State<Db>, id: i64) -> Result<()> {
    health::delete(&db.conn(), id)
}

#[tauri::command]
pub fn list_health_doses(db: State<Db>, from: String) -> Result<Vec<HealthDose>> {
    health::list_doses(&db.conn(), &from)
}

#[tauri::command]
pub fn take_health_dose(
    db: State<Db>,
    habit_id: i64,
    date: String,
    time: String,
) -> Result<HealthDose> {
    health::take(&db.conn(), habit_id, &date, &time)
}

#[tauri::command]
pub fn untake_health_dose(db: State<Db>, habit_id: i64, date: String, time: String) -> Result<()> {
    health::untake(&db.conn(), habit_id, &date, &time)
}
