// @ts-ignore: new import-scheme (GS >=45)
import GLib from 'gi://GLib';
// @ts-ignore: new import-scheme (GS >=45)
import Gio from 'gi://Gio';
// @ts-ignore: new import-scheme (GS >=45)
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';
// @ts-ignore: new import-scheme (GS >=45)
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import * as Log from './modules/log';
import * as Panel from './modules/panel';
import { IEnableableModule } from './interfaces/iEnableableModule';

export default class SuperGfxExtension
  extends Extension
  implements IEnableableModule
{
  private gpuModeIndicator?: any = null;
  private quickToggles?: any = null;
  private systemMenu?: any = null;

  /**
   * GJS enable() implementation - enables the extension (called by GS)
   * @returns {boolean} enable state
   */
  public enable(): boolean {
    // new async loading since GS 45
    if (Main.panel.statusArea.quickSettings._system)
      return this.enableSystemMenu();
    return this.enableSystemMenuQueued();
  }

  /**
   * enables the systemMenue (lazy)
   */
  enableSystemMenuQueued(): boolean {
    var success = false;
    GLib.idle_add(GLib.PRIORITY_DEFAULT, () => {
      if (!Main.panel.statusArea.quickSettings._system)
        return GLib.SOURCE_CONTINUE;

      success = this.enableSystemMenu();
      return GLib.SOURCE_REMOVE;
    });
    return success;
  }

  /**
   * enables the system (indicator) menu
   */
  private enableSystemMenu(): boolean {
    Gio.Resource.load(
      super.path +
        '/resources/org.gnome.Shell.Extensions.supergfxctl-gex.gresource'
    )._register();

    this.systemMenu = Main.panel.statusArea.quickSettings;

    if (typeof this.systemMenu == 'undefined') {
      Log.raw('init', 'system menu is not defined');
      return false;
    }

    this.gpuModeIndicator = new Panel.GpuModeIndicator();
    this.quickToggles = new Panel.GpuModeToggle(
      this.gpuModeIndicator,
      super.path,
      this
    );

    // must be populated in any case!
    this.gpuModeIndicator.quickSettingsItems.push(this.quickToggles);
    this.systemMenu._indicators.remove_child(this.systemMenu._system);
    this.systemMenu._indicators.add_child(this.gpuModeIndicator);
    this.systemMenu._indicators.add_child(this.systemMenu._system);

    // insert above Background-Processes
    this.systemMenu._addItems(this.gpuModeIndicator.quickSettingsItems);
    for (const item of this.gpuModeIndicator.quickSettingsItems) {
      this.systemMenu.menu._grid.set_child_below_sibling(
        item,
        this.systemMenu._backgroundApps.quickSettingsItems[0]
      );
    }

    return true;
  }

  /**
   * disables/unloads the extension
   */
  public disable(): void {
    this.quickToggles?.disable();
    this.gpuModeIndicator?.destroy();
    this.quickToggles = null;
    this.gpuModeIndicator = null;
  }
}

/**
 * main initiator, called by GS (extension)
 * @returns Extension instance (myself)
 */
export function init(): Extension {
  return new SuperGfxExtension();
}
