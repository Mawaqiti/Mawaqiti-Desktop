use serde::{Deserialize, Serialize};
use std::sync::{Condvar, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, RunEvent, WebviewUrl, WebviewWindowBuilder};

#[derive(Deserialize, Serialize, Clone)]
struct Alert {
    at: u64, // unix ms
    prayer: String,
    soon: bool,
}

#[derive(Default)]
struct State {
    alerts: Vec<Alert>,
    fired: u64,
}

#[derive(Default)]
struct Schedule(Mutex<State>, Condvar);

fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_millis() as u64
}

/// Shows the real popup for `prayer` (as a 5-minute warning) so users can see what reminders look like.
/// Async: building a window inside a sync command (main thread) deadlocks on Windows.
#[tauri::command]
async fn preview_alert(app: AppHandle, prayer: String) {
    show_alert(&app, &Alert { at: now_ms() + 5 * 60_000, prayer, soon: true });
}

#[tauri::command]
fn set_schedule(alerts: Vec<Alert>, sched: tauri::State<Schedule>) {
    let mut s = sched.0.lock().unwrap();
    let fired = s.fired;
    s.alerts = alerts.into_iter().filter(|a| a.at > fired).collect();
    sched.1.notify_one();
}

// Timing lives in Rust: WebView2 throttles JS timers in hidden windows to ~1/min.
fn scheduler(app: AppHandle) {
    let sched = app.state::<Schedule>();
    loop {
        let show = {
            let mut s = sched.0.lock().unwrap();
            let now = now_ms();
            let (due, rest): (Vec<_>, Vec<_>) =
                std::mem::take(&mut s.alerts).into_iter().partition(|a| a.at <= now);
            s.alerts = rest;
            s.fired = due.iter().map(|a| a.at).max().unwrap_or(s.fired);
            // After sleep/hibernate, skip stale alerts and show only the latest one.
            due.into_iter().filter(|a| now - a.at < 10 * 60_000).last()
        };
        // Lock released first: window creation hops to the main thread, which may be in set_schedule.
        if let Some(a) = show {
            show_alert(&app, &a);
        }
        let s = sched.0.lock().unwrap();
        let next = s.alerts.iter().map(|a| a.at).min().unwrap_or(u64::MAX);
        // Capped wait: the monotonic clock doesn't track suspend or clock changes.
        let wait = next.saturating_sub(now_ms()).min(30_000);
        drop(sched.1.wait_timeout(s, Duration::from_millis(wait)).unwrap());
    }
}

fn show_alert(app: &AppHandle, a: &Alert) {
    if let Some(w) = app.get_webview_window("alert") {
        let _ = w.destroy();
    }
    let (w, h, margin) = (360.0, 84.0, 12.0);
    let (mut x, mut y) = (0.0, 0.0);
    if let Ok(Some(m)) = app.primary_monitor() {
        let (wa, scale) = (m.work_area(), m.scale_factor());
        x = (wa.position.x as f64 + wa.size.width as f64) / scale - w - margin;
        y = (wa.position.y as f64 + wa.size.height as f64) / scale - h - margin;
    }
    let data = serde_json::to_string(a).unwrap();
    // Non-focusable + no activation so a running game never loses focus.
    let _ = WebviewWindowBuilder::new(app, "alert", WebviewUrl::App("alert".into()))
        .title("Mawaqiti")
        .inner_size(w, h)
        .position(x, y)
        .decorations(false)
        // Starts fully invisible; the page enables glass + shadow once its content is drawn,
        // so no empty box flashes up while WebView2 loads.
        .transparent(true)
        .shadow(false)
        .resizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .focused(false)
        .focusable(false)
        .initialization_script(format!("window.__ALERT__ = {data};"))
        .build();
}

fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
        return;
    }
    // Closing destroys the window so WebView2 (~130 MB) exits; rebuild it from the config on demand.
    if let Some(cfg) = app.config().app.windows.iter().find(|w| w.label == "main") {
        if let Ok(w) = WebviewWindowBuilder::from_config(app, cfg).and_then(|b| b.build()) {
            let _ = w.set_focus();
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(Schedule::default())
        .invoke_handler(tauri::generate_handler![set_schedule, preview_alert])
        .setup(|app| {
            let open = MenuItem::with_id(app, "open", "Open Mawaqiti", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("Mawaqiti")
                .menu(&Menu::with_items(app, &[&open, &quit])?)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, e| match e.id.as_ref() {
                    "open" => show_main(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, e| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = e
                    {
                        show_main(tray.app_handle());
                    }
                })
                .build(app)?;

            let handle = app.handle().clone();
            std::thread::spawn(move || scheduler(handle));
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|_, event| {
            // Closing the last window keeps the app in the tray (reminders keep running); only Quit exits.
            if let RunEvent::ExitRequested { api, code: None, .. } = event {
                api.prevent_exit();
            }
        });
}
