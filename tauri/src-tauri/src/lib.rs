use serde::{Deserialize, Serialize};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, RunEvent, WindowEvent,
};
use tauri_plugin_positioner::{Position, WindowExt};

pub struct AppState {
    pub token: Mutex<Option<String>>,
}

const API_URL: &str = match option_env!("TODAYDOO_API_URL") {
    Some(url) => url,
    None => "https://todaydoo-production.up.railway.app",
};
const TRAY_ID: &str = "todaydoo-tray";
const REFRESH_INTERVAL: Duration = Duration::from_secs(5 * 60);

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Todo {
    id: i64,
    title: String,
    date: String,
    priority: String,
    done: bool,
}

#[derive(Serialize)]
struct DonePatch {
    done: bool,
}

async fn request_pending(token: Option<String>) -> Result<Vec<Todo>, String> {
    let mut req = reqwest::Client::new().get(format!("{API_URL}/todos/pending"));
    if let Some(t) = token {
        req = req.header("Authorization", format!("Bearer {t}"));
    }
    let res = req
        .send()
        .await
        .map_err(|e| format!("서버에 연결하지 못했어요: {e}"))?;
    if !res.status().is_success() {
        return Err(format!("할일을 불러오지 못했어요 ({})", res.status().as_u16()));
    }
    res.json::<Vec<Todo>>()
        .await
        .map_err(|e| format!("응답을 읽지 못했어요: {e}"))
}

fn set_tray_count(app: &AppHandle, count: usize) {
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        let title = if count == 0 { None } else { Some(count.to_string()) };
        let _ = tray.set_title(title);
    }
}

#[tauri::command]
fn set_token(state: tauri::State<'_, AppState>, token: String) {
    *state.token.lock().unwrap() = Some(token);
}

#[tauri::command]
async fn fetch_pending(app: AppHandle, state: tauri::State<'_, AppState>) -> Result<Vec<Todo>, String> {
    let token = state.token.lock().unwrap().clone();
    let todos = request_pending(token).await?;
    set_tray_count(&app, todos.len());
    Ok(todos)
}

#[tauri::command]
async fn set_done(id: i64, done: bool, state: tauri::State<'_, AppState>) -> Result<Todo, String> {
    let token = state.token.lock().unwrap().clone();
    let mut req = reqwest::Client::new()
        .patch(format!("{API_URL}/todos/{id}"))
        .json(&DonePatch { done });
    if let Some(t) = token {
        req = req.header("Authorization", format!("Bearer {t}"));
    }
    let res = req
        .send()
        .await
        .map_err(|e| format!("서버에 연결하지 못했어요: {e}"))?;
    if !res.status().is_success() {
        return Err(format!("할일을 바꾸지 못했어요 ({})", res.status().as_u16()));
    }
    res.json::<Todo>()
        .await
        .map_err(|e| format!("응답을 읽지 못했어요: {e}"))
}

#[tauri::command]
fn open_main(app: AppHandle) {
    if let Some(tray) = app.get_webview_window("tray") {
        let _ = tray.hide();
    }
    show_main(&app);
}

fn show_main(app: &AppHandle) {
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.show();
        let _ = main.unminimize();
        let _ = main.set_focus();
    }
}

fn toggle_tray_window(app: &AppHandle) {
    let Some(win) = app.get_webview_window("tray") else { return };
    if win.is_visible().unwrap_or(false) {
        let _ = win.hide();
        return;
    }
    let _ = win.move_window(Position::TrayBottomCenter);
    let _ = win.show();
    let _ = win.set_focus();
    let _ = win.emit("tray-opened", ());
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_positioner::init())
        .manage(AppState { token: Mutex::new(None) })
        .invoke_handler(tauri::generate_handler![set_token, fetch_pending, set_done, open_main])
        .setup(|app| {
            let open = MenuItem::with_id(app, "open", "TodayDoo 열기", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "종료", true, Some("CmdOrCtrl+Q"))?;
            let menu = Menu::with_items(app, &[&open, &quit])?;

            TrayIconBuilder::with_id(TRAY_ID)
                .icon_templated(tauri::include_image!("icons/tray.png"))
                .tooltip("TodayDoo")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => show_main(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    let app = tray.app_handle();
                    tauri_plugin_positioner::on_tray_event(app, &event);
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        toggle_tray_window(app);
                    }
                })
                .build(app)?;

            let handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                loop {
                    tokio::time::sleep(REFRESH_INTERVAL).await;
                    let token = handle.state::<AppState>().token.lock().unwrap().clone();
                    if let Ok(todos) = request_pending(token).await {
                        set_tray_count(&handle, todos.len());
                    }
                }
            });

            Ok(())
        })
        .on_window_event(|window, event| match (window.label(), event) {
            ("tray", WindowEvent::Focused(false)) => {
                let _ = window.hide();
            }
            ("main", WindowEvent::CloseRequested { api, .. }) => {
                api.prevent_close();
                let _ = window.hide();
            }
            _ => {}
        })
        .build(tauri::generate_context!())
        .expect("TodayDoo 앱을 시작하지 못했어요")
        .run(|app, event| {
            if let RunEvent::Reopen { .. } = event {
                show_main(app);
            }
        });
}
