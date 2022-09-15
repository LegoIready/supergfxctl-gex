declare const global: any, imports: any;
declare var ext: Extension;
const Main = imports.ui.main;
const Config = imports.misc.config;
// @ts-ignore
const Me = imports.misc.extensionUtils.getCurrentExtension();
const { Gio } = imports.gi;

import * as Log from './modules/log';
import * as Panel from './modules/panel';
// @ts-ignore
import * as Resources from './modules/resources';

import {IEnableableModule} from './interfaces/iEnableableModule';

export class Extension implements IEnableableModule {
    public gpuModeIndicatorInstance = null;
    gpuModeClient = null;
    systemMenu = null;

    constructor() {
        // nothing
    }

    enable() {
        Gio.Resource.load(
            `${Me.path}/resources/org.gnome.Shell.Extensions.supergfxctl-gex.gresource`
        )._register();

        this.systemMenu = this.getSystemMenu();

        if (typeof this.systemMenu == 'undefined'){
            Log.raw('init', 'system menu is not defined');
            return false;
        }

        if (this.systemMenu._powerProfiles) {
            this.gpuModeIndicatorInstance = new Panel.gpuModeIndicator();

            // removing the power item and adding it afterwards
            // any ability to change the positions of childs?
            this.systemMenu._indicators.remove_child(this.systemMenu._power);
            this.systemMenu._indicators.add_child(this.gpuModeIndicatorInstance);

            const menuItems = this.systemMenu.menu._getMenuItems();
            const powerMenuItemIndex = this.systemMenu._powerProfiles ? menuItems.indexOf(this.systemMenu._powerProfiles.menu) : -1;
            const menuIndex = powerMenuItemIndex > -1 ? powerMenuItemIndex + 1 : 3;

            this.systemMenu.menu.addMenuItem(this.gpuModeIndicatorInstance.menu, menuIndex);
            this.systemMenu._indicators.add_child(this.systemMenu._power);
        }
    }

    disable() {
        this.gpuModeIndicatorInstance.stop();
        this.gpuModeIndicatorInstance.menu.destroy();
        this.gpuModeIndicatorInstance.menu = null;
        this.gpuModeIndicatorInstance.destroy();
        this.gpuModeIndicatorInstance = null;
    }

    public getSystemMenu() {
        if (parseInt(Config.PACKAGE_VERSION) < 43) {
            return Main.panel.statusArea.aggregateMenu;
        } else {
            return Main.panel.statusArea.quickSettings;
        }
    }
}

// @ts-ignore
function init() {
    ext = new Extension();
    return ext;
}
