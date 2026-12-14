use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::{Condvar, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, RunEvent, WebviewUrl, WebviewWindowBuilder, Wry};
use tauri_plugin_updater::UpdaterExt;
use tauri_plugin_window_state::StateFlags;

#[derive(Deserialize, Serialize, Clone)]
struct Alert {
    at: u64, // unix ms
    prayer: String,
    soon: bool,
}

/// Tray texts in the app's language, sent with the schedule (Rust has no translations of its own).
#[derive(Deserialize, Default)]
#[serde(rename_all = "camelCase")]
struct Labels {
    names: HashMap<String, String>, // prayer key -> display name
    in_hm: String,                  // e.g. "in {h}h {m}m"
    in_m: String,                   // e.g. "in {m} min"
    open: String,
    quit: String,
    update: String, // e.g. "Install update {v}"
}

#[derive(Default)]
struct State {
    alerts: Vec<Alert>,
    fired: u64,
    labels: Labels,
}

/// The tray menu items whose text changes at runtime.
struct TrayItems {
    next: MenuItem<Wry>,
    open: MenuItem<Wry>,
    quit: MenuItem<Wry>,
    menu: Menu<Wry>,
}

/// An update found by the daily check, waiting for the user to click "Install update" in the tray.
#[derive(Default)]
struct PendingUpdate(Mutex<Option<tauri_plugin_updater::Update>>);

/// Checks GitHub Releases a minute after start, then daily. Never installs on its own: it only adds
/// "Install update" to the tray menu, so the app never restarts in the middle of a game.
fn update_checker(app: AppHandle) {
    std::thread::sleep(Duration::from_secs(60));
    loop {
        let found = app
            .updater()
            .ok()
            .and_then(|u| tauri::async_runtime::block_on(u.check()).ok().flatten());
        if let Some(update) = found {
            let label = app
                .state::<Schedule>()
                .0
                .lock()
                .unwrap()
                .labels
                .update
                .clone();
            let text = if label.is_empty() {
                "Install update {v}".into()
            } else {
                label
            }
            .replace("{v}", &update.version);
            let items = app.state::<TrayItems>();
            if let Ok(item) = MenuItem::with_id(&app, "update", text, true, None::<&str>) {
                let _ = items.menu.insert(&item, 2); // after the next-prayer line and its separator
            }
            *app.state::<PendingUpdate>().0.lock().unwrap() = Some(update);
            return; // offered once per run
        }
        std::thread::sleep(Duration::from_secs(24 * 3600)); // offline or up to date: try again tomorrow
    }
}

/// Downloads and installs the pending update (Windows runs the installer, then the app restarts).
fn install_update(app: &AppHandle) {
    let Some(update) = app.state::<PendingUpdate>().0.lock().unwrap().take() else {
        return;
    };
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        if update.download_and_install(|_, _| {}, || {}).await.is_ok() {
            app.restart();
        }
    });
}

/// ("Asr · in 1h 23m", minutes left, prayer key) for the next prayer, or None before the window has sent a schedule.
fn next_text(s: &State, now: u64) -> Option<(String, u64, String)> {
    let next = s
        .alerts
        .iter()
        .filter(|a| !a.soon && a.at > now)
        .min_by_key(|a| a.at)?;
    let name = s.labels.names.get(&next.prayer).unwrap_or(&next.prayer);
    let mins = (next.at - now).div_ceil(60_000);
    let left = if mins >= 60 {
        s.labels
            .in_hm
            .replace("{h}", &(mins / 60).to_string())
            .replace("{m}", &(mins % 60).to_string())
    } else {
        s.labels.in_m.replace("{m}", &mins.to_string())
    };
    Some((format!("{name} · {left}"), mins, next.prayer.clone()))
}

/// Tray icon for the next prayer (the app's Lucide icon), with a red dot in its last 5 minutes.
/// PNGs in icons/tray/ are rendered from the same icons src/lib/ui.ts uses.
fn prayer_icon(prayer: &str, soon: bool) -> Option<tauri::image::Image<'static>> {
    let png: &[u8] = match (prayer, soon) {
        ("fajr", false) => include_bytes!("../icons/tray/fajr.png"),
        ("fajr", true) => include_bytes!("../icons/tray/fajr-soon.png"),
        ("dhuhr", false) => include_bytes!("../icons/tray/dhuhr.png"),
        ("dhuhr", true) => include_bytes!("../icons/tray/dhuhr-soon.png"),
        ("asr", false) => include_bytes!("../icons/tray/asr.png"),
        ("asr", true) => include_bytes!("../icons/tray/asr-soon.png"),
        ("maghrib", false) => include_bytes!("../icons/tray/maghrib.png"),
        ("maghrib", true) => include_bytes!("../icons/tray/maghrib-soon.png"),
        ("isha", false) => include_bytes!("../icons/tray/isha.png"),
        ("isha", true) => include_bytes!("../icons/tray/isha-soon.png"),
        _ => return None,
    };
    tauri::image::Image::from_bytes(png).ok()
}

#[derive(Default)]
struct Schedule(Mutex<State>, Condvar);

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_millis() as u64
}

/// Shows the real popup for `prayer` (as a 5-minute warning) so users can see what reminders look like.
/// Async: building a window inside a sync command (main thread) deadlocks on Windows.
#[tauri::command]
async fn preview_alert(app: AppHandle, prayer: String) {
    show_alert(
        &app,
        &Alert {
            at: now_ms() + 5 * 60_000,
            prayer,
            soon: true,
        },
    );
}

#[tauri::command]
fn set_schedule(
    alerts: Vec<Alert>,
    labels: Labels,
    sched: tauri::State<Schedule>,
    items: tauri::State<TrayItems>,
) {
    let _ = items.open.set_text(&labels.open);
    let _ = items.quit.set_text(&labels.quit);
    let mut s = sched.0.lock().unwrap();
    let fired = s.fired;
    s.alerts = alerts.into_iter().filter(|a| a.at > fired).collect();
    s.labels = labels;
    sched.1.notify_one(); // wakes the scheduler, which also refreshes the tray text
}

// Timing lives in Rust: WebView2 throttles JS timers in hidden windows to ~1/min.
fn scheduler(app: AppHandle) {
    let sched = app.state::<Schedule>();
    let (mut shown, mut shown_icon) = (None, None); // only touch the tray when something changed
    loop {
        let (show, text) = {
            let mut s = sched.0.lock().unwrap();
            let now = now_ms();
            let (due, rest): (Vec<_>, Vec<_>) = std::mem::take(&mut s.alerts)
                .into_iter()
                .partition(|a| a.at <= now);
            s.alerts = rest;
            s.fired = due.iter().map(|a| a.at).max().unwrap_or(s.fired);
            // After sleep/hibernate, skip stale alerts and show only the latest one.
            (
                due.into_iter().filter(|a| now - a.at < 10 * 60_000).last(),
                next_text(&s, now),
            )
        };
        // Lock released first: window creation hops to the main thread, which may be in set_schedule.
        if let Some(a) = show {
            show_alert(&app, &a);
        }
        if let (Some((t, mins, prayer)), Some(tray)) = (&text, app.tray_by_id("main")) {
            if shown.as_ref() != Some(t) {
                let _ = tray.set_tooltip(Some(t));
                let _ = app.state::<TrayItems>().next.set_text(t);
                shown = Some(t.clone());
            }
            let icon = Some((prayer.clone(), *mins <= 5));
            if icon != shown_icon {
                if let Some(img) = prayer_icon(prayer, *mins <= 5) {
                    let _ = tray.set_icon(Some(img));
                }
                shown_icon = icon;
            }
        }
        let s = sched.0.lock().unwrap();
        let next = s.alerts.iter().map(|a| a.at).min().unwrap_or(u64::MAX);
        // Capped wait: the monotonic clock doesn't track suspend or clock changes; 30 s also keeps
        // the tray's minute countdown fresh.
        let wait = next.saturating_sub(now_ms()).min(30_000);
        drop(
            sched
                .1
                .wait_timeout(s, Duration::from_millis(wait))
                .unwrap(),
        );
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
    // Closing destroys the window so WebView2 (~130 MB) exits; rebuild it from the config on demand
    // (the config creates it hidden, see run()).
    if let Some(cfg) = app.config().app.windows.iter().find(|w| w.label == "main") {
        if let Ok(w) = WebviewWindowBuilder::from_config(app, cfg).and_then(|b| b.build()) {
            let _ = w.show();
            let _ = w.set_focus();
        }
    }
}

/// Passed by the "start with Windows" entry: start quietly in the tray instead of opening the window.
const AUTOSTART_ARG: &str = "--autostart";

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // Must stay the FIRST plugin (`tauri add` inserts new plugins above it, so check after adding one):
        // a second launch hands off to this copy before any other plugin starts, so reminders never fire
        // twice and its window-state never overwrites the real one on exit.
        .plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            if !args.iter().any(|a| a == AUTOSTART_ARG) {
                show_main(app);
            }
        }))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        // Remember the main window's size and position. Not visibility (it starts hidden for quiet launches)
        // and not the reminder popup (always placed bottom-right).
        .plugin(
            tauri_plugin_window_state::Builder::new()
                .with_state_flags(StateFlags::all() - StateFlags::VISIBLE)
                .with_denylist(&["alert"])
                .build(),
        )
        .plugin(
            tauri_plugin_autostart::Builder::new()
                .arg(AUTOSTART_ARG)
                .build(),
        )
        .manage(Schedule::default())
        .invoke_handler(tauri::generate_handler![set_schedule, preview_alert])
        .setup(|app| {
            // Top line shows the next prayer; disabled so it reads as a label. Texts update from the schedule.
            let next = MenuItem::with_id(app, "next", "Mawaqiti", false, None::<&str>)?;
            let open = MenuItem::with_id(app, "open", "Open Mawaqiti", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let sep = PredefinedMenuItem::separator(app)?;
            let menu = Menu::with_items(app, &[&next, &sep, &open, &quit])?;
            TrayIconBuilder::with_id("main")
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("Mawaqiti")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, e| match e.id.as_ref() {
                    "open" => show_main(app),
                    "update" => install_update(app),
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

            app.manage(TrayItems {
                next,
                open,
                quit,
                menu,
            });
            app.manage(PendingUpdate::default());

            // The main window is created hidden. A normal launch shows it; a login launch leaves it hidden,
            // and the page closes it once it has handed over the schedule.
            if !std::env::args().any(|a| a == AUTOSTART_ARG) {
                show_main(app.handle());
            }
            let handle = app.handle().clone();
            std::thread::spawn(move || scheduler(handle));
            let handle = app.handle().clone();
            std::thread::spawn(move || update_checker(handle));
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|_, event| {
            // Closing the last window keeps the app in the tray (reminders keep running); only Quit exits.
            if let RunEvent::ExitRequested {
                api, code: None, ..
            } = event
            {
                api.prevent_exit();
            }
        });
}

#[cfg(test)]
mod tests {
    use super::*;

    fn state(alerts: Vec<Alert>) -> State {
        let labels = Labels {
            names: HashMap::from([
                ("asr".into(), "Asr".into()),
                ("maghrib".into(), "Maghrib".into()),
            ]),
            in_hm: "in {h}h {m}m".into(),
            in_m: "in {m} min".into(),
            ..Default::default()
        };
        State {
            alerts,
            fired: 0,
            labels,
        }
    }
    const MIN: u64 = 60_000;

    #[test]
    fn next_text_picks_the_next_on_time_alert_and_rounds_up() {
        let s = state(vec![
            Alert {
                at: 200 * MIN,
                prayer: "maghrib".into(),
                soon: false,
            },
            Alert {
                at: 83 * MIN,
                prayer: "asr".into(),
                soon: true,
            }, // 5-min warnings are skipped
            Alert {
                at: 88 * MIN,
                prayer: "asr".into(),
                soon: false,
            },
        ]);
        let text = |now| next_text(&s, now).map(|(t, _, _)| t);
        assert_eq!(text(0).as_deref(), Some("Asr · in 1h 28m"));
        assert_eq!(text(88 * MIN - 30_000).as_deref(), Some("Asr · in 1 min")); // 30 s left shows 1 min
        assert_eq!(text(88 * MIN).as_deref(), Some("Maghrib · in 1h 52m"));
        assert_eq!(next_text(&state(vec![]), 0), None);
    }

    /// The page's `set_schedule` payload must deserialize. A key mismatch here once silently dropped every
    /// schedule (no reminders, tray stuck on the logo). The same fixture is checked by tests/prayer.test.mjs.
    #[test]
    fn page_payload_is_accepted() {
        let v: serde_json::Value =
            serde_json::from_str(include_str!("../../tests/fixtures/set-schedule.json")).unwrap();
        let labels: Labels = serde_json::from_value(v["labels"].clone())
            .expect("labels from the page must deserialize");
        let alerts: Vec<Alert> = serde_json::from_value(v["alerts"].clone())
            .expect("alerts from the page must deserialize");
        assert_eq!(
            (labels.in_hm.as_str(), labels.in_m.as_str()),
            ("in {h}h {m}m", "in {m} min")
        );
        assert_eq!(alerts.len(), 2);
    }

    /// `tauri add` inserts plugins at the top of the builder chain. Single-instance must stay first, or a
    /// second launch starts other plugins (window-state saving over the real window) before it hands off.
    #[test]
    fn single_instance_is_the_first_plugin() {
        let src = include_str!("lib.rs");
        let first = src.find(".plugin(").expect("no plugins registered");
        assert!(
            src[first..].starts_with(".plugin(tauri_plugin_single_instance::init"),
            "the first .plugin(...) in run() must be single-instance"
        );
    }

    #[test]
    fn every_prayer_has_a_tray_icon_with_and_without_the_dot() {
        for p in ["fajr", "dhuhr", "asr", "maghrib", "isha"] {
            for soon in [false, true] {
                let img = prayer_icon(p, soon).unwrap_or_else(|| panic!("{p} soon={soon}"));
                assert_eq!((img.width(), img.height()), (32, 32));
            }
        }
        assert!(prayer_icon("sunrise", false).is_none()); // never the next prayer
    }
}
