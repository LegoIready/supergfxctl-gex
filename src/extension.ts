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
  public quickToggles = null;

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

    this.gpuModeIndicatorInstance = new Panel.gpuModeIndicator43();
    this.quickToggles = new Panel.gpuModeIndicator();
  }

  public populate(){
    this.gpuModeIndicatorInstance._indicator = this.gpuModeIndicatorInstance._addIndicator();
    this.gpuModeIndicatorInstance._indicator.visible = true;
    this.gpuModeIndicatorInstance.quickSettingsItems.push(this.quickToggles);

    this.systemMenu._indicators.remove_child(this.systemMenu._system);
    this.systemMenu._indicators.add_child(this.gpuModeIndicatorInstance);

    this.systemMenu._addItems(
      this.gpuModeIndicatorInstance.quickSettingsItems
    );

    this.systemMenu._indicators.add_child(this.systemMenu._system);
  }

  disable() {
    this.quickToggles.stop();
    this.quickToggles.destroy();
    this.quickToggles = null;
    this.gpuModeIndicatorInstance.destroy();
    this.gpuModeIndicatorInstance = null;
  }
}

// @ts-ignore
function init() {
  supergfxctlGexExtensionInstance = new Extension();
  return supergfxctlGexExtensionInstance;
}
