declare const global: any, imports: any;
declare var ext: any;
//@ts-ignore
const Me = imports.misc.extensionUtils.getCurrentExtension();

const { Gio, GLib, GObject, St } = imports.gi;
const { popupMenu } = imports.ui;
const { QuickMenuToggle, SystemIndicator } = imports.ui.quickSettings;

//@ts-ignore
const Log = Me.imports.modules.log;
//@ts-ignore
import * as Resources from "./resources";

export const Title = "supergfxctl";

// @ts-ignore
const gfxLabels: string[] = [
  "hybrid",
  "dedicated",
  "integrated",
  "compute",
  "vfio",
  "egpu",
  "unknown"
];
const gfxLabelsMenu: string[] = [
  "Hybrid",
  "Dedicated",
  "Integrated",
  "Compute",
  "VFIO",
  "e-GPU",
  "unknown"
];
// @ts-ignore
const powerLabel: string[] = ["active", "suspended", "off", "unknown"];
// @ts-ignore
const userAction: string[] = ["logout", "reboot", "integrated", "none"];
// @ts-ignore
const acls: boolean[][] = [
  // access branches:
  // [hybrid, dedicated, integrated, compute, vfio, egpu]
  [true, true, true, false, false, true], // hybrid
  [true, true, true, false, false, true], // dedicated
  [true, true, true, true, true, true], // integrated
  [true, false, true, true, true, false], // compute
  [true, false, true, true, true, false], // vfio
  [true, true, true, true, true, true] // egpu
];

export const gpuModeIndicator43 = GObject.registerClass(
  class gpuModeIndicator43 extends SystemIndicator {
    _init() {
      super._init();

      this._indicator = this._addIndicator();

      this._indicator.visible = true;

      this.quickSettingsItems.push(quickToggles);
    }
  }
);

export const gpuModeIndicator = GObject.registerClass(
  class gpuModeIndicator extends QuickMenuToggle {
    connected: boolean = false;
    pollerDelayTicks: number = 0;
    timeoutPollerGpuPower: number | null = null;
    _supported = [];
    _vendor: string = "";
    _lastState: number = 6;
    _powerState: number = 3;

    _init() {
      super._init();

      this._gpuModeItems = new Map();
      this._updateMenu = true;

      this._createProxy();
    }

    _createProxy() {
      let xml = Resources.File.DBus("org-supergfxctl-gfx-4");
      this._proxy = new Gio.DBusProxy.makeProxyWrapper(xml)(
        Gio.DBus.system,
        "org.supergfxctl.Daemon",
        "/org/supergfxctl/Gfx",
        // @ts-ignore
        (proxy, e) => {
          if (e) {
            Log.error(
              "Graphics Mode DBus initialization using supergfxctl failed!",
              e
            );
          } else {
            try {
              this.connected = true;

              this.connectSignal();
              this.getSupported();
              this.getVendor();
              this.getGfxMode();
              this.getGpuPower();

              this._gpuModeSection = new popupMenu.PopupMenuSection();
              this.menu.addMenuItem(this._gpuModeSection);
              this.label = `${gfxLabelsMenu[this._lastState]} (${powerLabel[
                this._powerState
              ]})`;
              this.gicon = Gio.icon_new_for_string(
                `${Me.path}/icons/scalable/gpu-${gfxLabels[
                  this._lastState
                ]}${powerLabel[this._powerState] == "active"
                  ? "-active"
                  : ""}.svg`
              );
              this.menu.setHeader(
                Gio.icon_new_for_string(
                  `${Me.path}/icons/scalable/gpu-${gfxLabels[
                    this._lastState
                  ]}${powerLabel[this._powerState] == "active"
                    ? "-active"
                    : ""}.svg`
                ),
                `${gfxLabelsMenu[this._lastState]} (${powerLabel[
                  this._powerState
                ]})`
              );

              this._sync();
            } catch (e) {
              Log.error(
                "Graphics Mode DBus initialization using supergfxctl failed after making the connection!",
                e
              );
            }
          }
        }
      );
    }

    _sync() {
      if (this._updateMenu) {
        this._gpuModeSection.removeAll();
        this._gpuModeItems.clear();

        for (const key in this._supported) {
          if (Object.prototype.hasOwnProperty.call(this._supported, key)) {
            const element = this._supported[key];

            // don't show dedicated with AMD
            if (gfxLabels[element] == "dedicated" && this._vendor == "AMD")
              continue;

            const item = new popupMenu.PopupImageMenuItem(
              gfxLabelsMenu[element],
              Gio.icon_new_for_string(
                `${Me.path}/icons/scalable/gpu-${gfxLabels[element]}.svg`
              )
            );
            item.connect("activate", () => {
              this.setGfxMode(element);
            });
            this._gpuModeItems.set(element, item);
            this._gpuModeSection.addMenuItem(item);
          }
        }

        this._gpuModeSection.addMenuItem(
          new popupMenu.PopupSeparatorMenuItem()
        );

        this._gpuModeSection.addMenuItem(
          new popupMenu.PopupImageMenuItem(
            `dedicated GPU is ${powerLabel[this._powerState]}`,
            Gio.icon_new_for_string(
              `${Me.path}/icons/scalable/dgpu-${powerLabel[
                this._powerState
              ]}.svg`
            )
          )
        );

        this.label = `${gfxLabelsMenu[this._lastState]} (${powerLabel[
          this._powerState
        ]})`;
        this.gicon = Gio.icon_new_for_string(
          `${Me.path}/icons/scalable/gpu-${gfxLabels[
            this._lastState
          ]}${powerLabel[this._powerState] == "active" ? "-active" : ""}.svg`
        );

        this.setIndicator();

        this._updateMenu = false;
      }

      for (const [profile, item] of this._gpuModeItems) {
        item.setOrnament(
          profile === this._lastState
            ? popupMenu.Ornament.DOT
            : popupMenu.Ornament.NONE
        );
      }

      this.menu.setHeader(
        Gio.icon_new_for_string(
          `${Me.path}/icons/scalable/gpu-${gfxLabels[
            this._lastState
          ]}${powerLabel[this._powerState] == "active" ? "-active" : ""}.svg`
        ),
        `${gfxLabelsMenu[this._lastState]} (${powerLabel[this._powerState]})`
      );
    }

    setIndicator() {
      ext.gpuModeIndicatorInstance.remove_actor(
        ext.gpuModeIndicatorInstance._indicator
      );
      ext.gpuModeIndicatorInstance._indicator = new St.Icon({
        gicon: Gio.icon_new_for_string(
          `${Me.path}/icons/scalable/gpu-${gfxLabels[
            quickToggles._lastState
          ]}${powerLabel[quickToggles._powerState] == "active"
            ? "-active"
            : ""}.svg`
        ),
        style_class: "supergfxctl-gex panel-icon system-status-icon"
      });
      ext.gpuModeIndicatorInstance.add_actor(
        ext.gpuModeIndicatorInstance._indicator
      );
    }

    connectSignal() {
      this._proxy.connectSignal(
        "NotifyAction",
        // @ts-ignore
        (proxy: any = null, name: string, value: number) => {
          let newMode = parseInt(this._proxy.ModeSync());

          let msg = `Graphics Mode has changed.`;

          if (userAction[value] === "integrated") {
            msg = `You must switch to Integrated mode before switching to Compute or VFIO.`;
            newMode = this.lastState;
          } else if (userAction[value] !== "none") {
            msg = `Graphics Mode changed. Please save your work and ${userAction[
              value
            ]} to apply the changes.`;
            if (newMode !== this.lastState) this.lastState = newMode;
          } else {
            if (newMode !== this.lastState) {
              msg = `Graphics Mode changed to ${this.gfxLabels[newMode]}`;
              this.lastState = newMode;
            }
          }

          this._sync();

          ext.notify(
            ext.title,
            msg,
            `scalable/notification-${userAction[value]}.svg`,
            userAction[value]
          );
        }
      );

      try {
        this.timeoutPollerGpuPower = GLib.timeout_add_seconds(
          GLib.PRIORITY_DEFAULT,
          1,
          this.pollerGpuPower.bind(this)
        );
      } catch (e) {
        Log.error(
          `Graphics Mode DBus power mode Poller initialization failed!`,
          e
        );
      }
    }

    getSupported(): boolean {
      if (this.connected) {
        try {
          let supported = this._proxy.SupportedSync();
          for (const [_key, _value] of Object.entries(supported)) {
            if (typeof _value == "object") {
              //@ts-ignore
              for (const [_keyInner, _valueInner] of Object.entries(_value)) {
                //@ts-ignore
                this._supported[parseInt(_keyInner)] = parseInt(_valueInner);
              }
            }
          }

          return true;
        } catch (e) {
          Log.error("Graphics Mode DBus: get current mode failed!", e);
        }
      }

      return false;
    }

    getVendor(): string {
      if (this.connected) {
        try {
          this._vendor = this._proxy.VendorSync();
          return this._vendor;
        } catch (e) {
          Log.error("Graphics Mode DBus: get current vendor failed!", e);
        }
      }
      return "";
    }

    getGfxMode(): number {
      if (this.connected) {
        try {
          this._lastState = parseInt(this._proxy.ModeSync());
          return this._lastState;
        } catch (e) {
          Log.error("Graphics Mode DBus: get current mode failed!", e);
        }
      }

      // 6 = unknown
      return 6;
    }

    setGfxMode(mode: number) {
      if (this.connected) {
        try {
          this._proxy.SetModeSync(mode);
          return true;
        } catch (e) {
          Log.error("Graphics Mode DBus switching failed!", e);
          ext.notify(ext.title, e.toString(), "gif/fire.gif");
        }
      }

      return false;
    }

    getGpuPower() {
      if (this.connected) {
        try {
          this._powerState = parseInt(
            this._proxy.PowerSync().toString().trim()
          );
          return true;
        } catch (e) {
          Log.error("Graphics Mode DBus getting power mode failed!", e);
        }
      }

      this._powerState = 3;
      return false;
    }

    pollerGpuPower() {
      if (this.connected && this.pollerDelayTicks <= 0) {
        try {
          this.getGpuPower();
          this.updatePanelPower();
        } catch (e) {
          Log.error(`Graphics Mode DBus power mode poller init failed!`, e);
        } finally {
          return this.connected ? GLib.SOURCE_CONTINUE : GLib.SOURCE_REMOVE;
        }
      } else if (this.connected && this.pollerDelayTicks > 0) {
        this.pollerDelayTicks--;
        return GLib.SOURCE_CONTINUE;
      } else {
        return GLib.SOURCE_REMOVE;
      }
    }

    updatePanelPower(gpuPowerLocal: number = this._powerState) {
      if (gpuPowerLocal !== this.lastStatePower) {
        this.lastStatePower = gpuPowerLocal;

        // if integrated and active show notification
        if (gpuPowerLocal == 0 && this.lastState == 1) {
          // let's check the mode
          try {
            let mode = parseInt(this._proxy.ModeSync());
            if (this.gfxLabels[mode] == "integrated")
              ext.notify(
                ext.title,
                `Your dedicated GPU turned on while you are on the integrated mode. This should not happen. It could be that another application rescanned your PCI bus. Rebooting is advised.`,
                "gif/fire.gif",
                "reboot"
              );
            else if (this.lastState !== mode) this.lastState = mode;
          } catch (e) {
            Log.error("Graphics Mode DBus getting mode failed!", e);
          }
        }

        this._updateMenu = true;
        this._sync();
      }
    }

    stop() {
      if (this.connected) {
        this.connected = false;
        GLib.Source.remove(this.timeoutPollerGpuPower);
        this.timeoutPollerGpuPower = null;
        this._proxy = null;
      }
    }
  }
);

export const quickToggles = new gpuModeIndicator();
