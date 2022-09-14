declare const global: any, imports: any;
declare var ext: Extension;
const Main = imports.ui.main;
const Config = imports.misc.config;
// @ts-ignore
const Me = imports.misc.extensionUtils.getCurrentExtension();
const { Gio, GLib } = imports.gi;
const {main, messageTray} = imports.ui;

import * as Log from './modules/log';
import * as Panel from './modules/panel43';

import {IEnableableModule} from './interfaces/iEnableableModule';

export class Extension implements IEnableableModule {
    public gpuModeIndicatorInstance = null;
    gpuModeClient = null;
    systemMenu = null;
    public gsVersion = 40;
    public title = "Super Graphics Control"

    constructor() {
        // nothing
    }

    enable() {
        this.gsVersion = parseInt(Config.PACKAGE_VERSION);

        this.systemMenu = Main.panel.statusArea.quickSettings;

        if (typeof this.systemMenu == 'undefined'){
            Log.raw('init', 'system menu is not defined');
            return false;
        }

        if (this.systemMenu._powerProfiles) {

            // removing the power item and adding it afterwards
            // any ability to change the positions of childs?
            this.gpuModeIndicatorInstance = new Panel.gpuModeIndicator43();
            this.systemMenu._indicators.remove_child(this.systemMenu._system);
            this.systemMenu._indicators.add_child(this.gpuModeIndicatorInstance);

            this.systemMenu._addItems(this.gpuModeIndicatorInstance.quickSettingsItems);

            this.systemMenu._indicators.add_child(this.systemMenu._system);
        }
    }

    disable() {
        Panel.quickToggles.stop();
        Panel.quickToggles.destroy();
        this.gpuModeIndicatorInstance.destroy();
        this.gpuModeIndicatorInstance = null;
    }

    public spawnCommandLine(command: string) {
        try {
            GLib.spawn_command_line_async(command);
        } catch (e) {
            Log.error(`Spawning command failed: ${command}`, e);
        }
    }

    public notify(
        msg: string = this.title,
        details: string,
        icon: string,
        action: string = ""
    ) {
        let gIcon = Gio.icon_new_for_string(`${Me.path}/icons/${icon}`);
        let params = { gicon: gIcon };
        let source = new messageTray.Source(msg, icon, params);
        let notification = new messageTray.Notification(
            source,
            msg,
            details,
            params
        );

        main.messageTray.add(source);
        notification.setTransient(true);

        if (action == "reboot") {
        notification.setUrgency(3);
        notification.addAction("Reboot Now!", () => {
            this.spawnCommandLine("systemctl reboot");
        });
        } else if (action == "logout") {
        notification.setUrgency(3);
        notification.addAction("Log Out Now!", () => {
            this.spawnCommandLine("gnome-session-quit");
        });
        } else {
        notification.setUrgency(2);
        }

        source.showNotification(notification);
    }
}

// @ts-ignore
function init() {
    ext = new Extension();
    return ext;
}
