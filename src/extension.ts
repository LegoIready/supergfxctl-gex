declare const global: any, imports: any;
declare var supergfxctlGexExtensionInstance: Extension;
const Main = imports.ui.main;
// @ts-ignore
const Me = imports.misc.extensionUtils.getCurrentExtension();

const { Gio } = imports.gi;

import * as Log from './modules/log';
import * as Panel from './modules/panel43';
// @ts-ignore
import * as Resources from './modules/resources';

import { IEnableableModule } from "./interfaces/iEnableableModule";

export class Extension implements IEnableableModule {
  public gpuModeIndicatorInstance = null;
  systemMenu = null;

  constructor() {
    // nothing
  }

  async enable() {
    Gio.Resource.load(
        `${Me.path}/resources/org.gnome.Shell.Extensions.supergfxctl-gex.gresource`
    )._register();

    this.systemMenu = Main.panel.statusArea.quickSettings;

    if (typeof this.systemMenu == "undefined") {
      Log.raw("init", "system menu is not defined");
      return false;
    }

    if (this.systemMenu._powerProfiles) {
      // removing the power item and adding it afterwards
      // any ability to change the positions of childs?
      await Panel.quickToggles.initManual();
      if (Panel.quickToggles.connected){
        this.gpuModeIndicatorInstance = new Panel.gpuModeIndicator43();
        this.systemMenu._indicators.remove_child(this.systemMenu._system);
        this.systemMenu._indicators.add_child(this.gpuModeIndicatorInstance);
  
        this.systemMenu._addItems(
          this.gpuModeIndicatorInstance.quickSettingsItems
        );
  
        this.systemMenu._indicators.add_child(this.systemMenu._system);
      }
    }
  }

  disable() {
    Panel.quickToggles.stop();
    Panel.quickToggles.destroy();
    this.gpuModeIndicatorInstance.destroy();
    this.gpuModeIndicatorInstance = null;
  }
}

// @ts-ignore
function init() {
  ext = new Extension();
  return ext;
}
