declare const global: any, imports: any;
declare var sgfxctlExtension: any; // TODO: check if this is really needed
//@ts-ignore
const Me = imports.misc.extensionUtils.getCurrentExtension();

const { Gio, GObject } = imports.gi;
const { popupMenu, main, messageTray } = imports.ui;
const { QuickMenuToggle, SystemIndicator } = imports.ui.quickSettings;

// use TS-like imports
import * as Labels from './labels';
import * as Log from './log';
import * as Resources from './resources';
import * as Helpers from './helpers';

export const Title = 'supergfxctl';

function notify(
  details: string,
  icon: string,
  action: string = '',
  urgency: number = 2
) {
  let gIcon = Resources.getIcon(icon);
  let params = { gicon: gIcon };
  let source = new messageTray.Source('Super Graphics Control', icon, params);
  let notification = new messageTray.Notification(
    source,
    'Super Graphics Control',
    details,
    params
  );

  main.messageTray.add(source);
  notification.setTransient(true);

  if (action == 'logout') {
    notification.setUrgency(3);
    notification.addAction('Log Out Now!', () => {
      Helpers.spawnCommandLine('gnome-session-quit');
    });
  } else {
    notification.setUrgency(urgency);
  }

  source.showNotification(notification);
}

export const gpuModeIndicator = GObject.registerClass(
  class gpuModeIndicator extends SystemIndicator {
    _init() {
      super._init();
    }
  }
);

export const gpuModeToggle = GObject.registerClass(
  class gpuModeToggle extends QuickMenuToggle {
    connected: boolean = false;
    _supported = [];
    _vendor: string = '';
    _lastState: number = 6;
    _powerState: number = 3;
    _version: string[] = ['0', '0', '0'];
    _versionTested: string[] = Me.metadata.supergfxctl.toString().split('.');
    _gsVer = Helpers.getGnomeShellVersion();

    _init() {
      super._init();

      this._gpuModeItems = new Map();
      this._updateMenu = true;

      this._createProxy();
    }

    _createProxy() {
      let xml = Resources.File.DBus('org-supergfxctl-gfx-5');
      this._proxy = new Gio.DBusProxy.makeProxyWrapper(xml)(
        Gio.DBus.system,
        'org.supergfxctl.Daemon',
        '/org/supergfxctl/Gfx',
        // @ts-ignore
        async (proxy, e) => {
          if (e) {
            Log.error(
              'Graphics Mode DBus initialization using supergfxctl failed!',
              e
            );
          } else {
            try {
              if (!this.getSupported())
                throw 'could not get supported GPU modes';
              this.connected = true;

              this.getVersion();
              this.getVendor();
              this.getGfxMode();
              this.getGpuPower();
              this.connectNotifySignal();
              this.connectPowerSignal();

              this._gpuModeSection = new popupMenu.PopupMenuSection();
              this.menu.addMenuItem(this._gpuModeSection);

              if (this._gsVer !== undefined && this._gsVer >= 44)
                // GS 44 and above
                this.title = `${Labels.gfxLabelsMenu[this._lastState]} (${
                  Labels.powerLabel[this._powerState]
                })`;
              // below GS 44
              else
                this.label = `${Labels.gfxLabelsMenu[this._lastState]} (${
                  Labels.powerLabel[this._powerState]
                })`;

              this.gicon = Resources.getIcon(
                `gpu-${Labels.gfxLabels[this._lastState]}${
                  Labels.powerLabelFilename[this._powerState] == 'active'
                    ? '-active'
                    : ''
                }`
              );

              this.menu.setHeader(
                Resources.getIcon(
                  `gpu-${Labels.gfxLabels[this._lastState]}${
                    Labels.powerLabelFilename[this._powerState] == 'active'
                      ? '-active'
                      : ''
                  }`
                ),
                `${Labels.gfxLabelsMenu[this._lastState]} (${
                  Labels.powerLabel[this._powerState]
                })`
              );

              this._sync();

              return true;
            } catch (e) {
              notify(
                'Could not establish connection to supergfxctl!',
                'gpu-integrated-active',
                '',
                3
              );

              Log.error(
                'Graphics Mode DBus initialization using supergfxctl failed after making the connection!',
                e
              );

              return false;
            }
          }
        }
      );

      return false;
    }

    _sync() {
      if (this._updateMenu) {
        this._gpuModeSection.removeAll();
        this._gpuModeItems.clear();

        if (Labels.gfxLabels[this._lastState] !== 'asusmuxdiscreet') {
          for (const key in this._supported) {
            if (Object.prototype.hasOwnProperty.call(this._supported, key)) {
              const element = this._supported[key];

              const item = new popupMenu.PopupImageMenuItem(
                Labels.gfxLabelsMenu[element],
                Resources.getIcon(`gpu-${Labels.gfxLabels[element]}`)
              );
              item.connect('activate', () => {
                this.setGfxMode(element);
              });
              this._gpuModeItems.set(element, item);
              this._gpuModeSection.addMenuItem(item);
            }
          }

          this._gpuModeSection.addMenuItem(
            new popupMenu.PopupSeparatorMenuItem()
          );
        }

        for (const [profile, item] of this._gpuModeItems) {
          item.setOrnament(
            profile === this._lastState
              ? popupMenu.Ornament.DOT
              : popupMenu.Ornament.NONE
          );
        }

        if (this._version !== this._versionTested) {
          let versionText = '';

          if (this._version[0] !== this._versionTested[0]) {
            versionText = `supergfxctl ${this._versionTested.join(
              '.'
            )}+ is required (${this._version.join('.')} installed)`;
          } else if (
            parseInt(this._version[1]) < parseInt(this._versionTested[1]) ||
            parseInt(this._version[2]) < parseInt(this._versionTested[2])
          ) {
            versionText = `newer point release of supergfxctl ${this._versionTested.join(
              '.'
            )}+ is required (${this._version.join('.')} installed)`;
          }

          if (versionText.length > 0) {
            const item = new popupMenu.PopupImageMenuItem(
              versionText,
              'software-update-urgent-symbolic'
            );

            item.connect('activate', () => {
              Helpers.spawnCommandLine(
                'xdg-open https://gitlab.com/asus-linux/supergfxctl/'
              );
            });

            this._gpuModeItems.set(0, item);
            this._gpuModeSection.addMenuItem(item);

            this._gpuModeSection.addMenuItem(
              new popupMenu.PopupSeparatorMenuItem()
            );
          }
        }

        let powerItem = new popupMenu.PopupImageMenuItem(
          `dedicated GPU is ${Labels.powerLabel[this._powerState]}`,
          Resources.getIcon(
            `dgpu-${Labels.powerLabelFilename[this._powerState]}`
          )
        );

        powerItem.sensitive = false;
        powerItem.active = false;

        this._gpuModeSection.addMenuItem(powerItem);

        if (this._gsVer !== undefined && this._gsVer >= 44)
          // GS 44 and above
          this.title = `${Labels.gfxLabelsMenu[this._lastState]} (${
            Labels.powerLabel[this._powerState]
          })`;
        // below GS 44
        else
          this.label = `${Labels.gfxLabelsMenu[this._lastState]} (${
            Labels.powerLabel[this._powerState]
          })`;

        this.gicon = Resources.getIcon(
          `gpu-${Labels.gfxLabels[this._lastState]}${
            Labels.powerLabelFilename[this._powerState] == 'active'
              ? '-active'
              : ''
          }`
        );

        this.setIndicator();

        this._updateMenu = false;
      }

      this.menu.setHeader(
        Resources.getIcon(
          `gpu-${Labels.gfxLabels[this._lastState]}${
            Labels.powerLabelFilename[this._powerState] == 'active'
              ? '-active'
              : ''
          }`
        ),
        `${Labels.gfxLabelsMenu[this._lastState]} (${
          Labels.powerLabel[this._powerState]
        })`
      );
    }

    setIndicator() {
      sgfxctlExtension.gpuModeIndicator.remove_actor(
        sgfxctlExtension.gpuModeIndicator._indicator
      );

      sgfxctlExtension.gpuModeIndicator._indicator.gicon = Resources.getIcon(
        `gpu-${Labels.gfxLabels[sgfxctlExtension.quickToggles._lastState]}${
          Labels.powerLabelFilename[
            sgfxctlExtension.quickToggles._powerState
          ] == 'active'
            ? '-active'
            : ''
        }`
      );
      sgfxctlExtension.gpuModeIndicator._indicator.style_class =
        'supergfxctl-gex panel-icon system-status-icon';

      sgfxctlExtension.gpuModeIndicator.add_actor(
        sgfxctlExtension.gpuModeIndicator._indicator
      );
    }

    connectNotifySignal() {
      try {
        this._proxy.connectSignal(
          'NotifyAction',
          // @ts-ignore
          (proxy: any = null, name: string, value: number) => {
            let newMode = parseInt(this._proxy.ModeSync());

            let details = `Graphics Mode has changed.`;

            let icon = 'gpu-integrated-active';

            if (Labels.userAction[value] === 'integrated') {
              details = `You must switch to Integrated mode before switching to VFIO.`;
            } else if (Labels.userAction[value] !== 'none') {
              details = `Graphics Mode changed. Please save your work and ${Labels.userAction[value]} to apply the changes.`;
              icon = 'reboot';
              if (newMode !== this._lastState) {
                this._lastState = newMode;
                this._updateMenu = true;
              }
            } else {
              if (newMode !== this._lastState) {
                details = `Graphics Mode changed to ${Labels.gfxLabels[newMode]}`;
                this._lastState = newMode;
                this._updateMenu = true;
              }
            }

            this._sync();

            notify(details, icon, Labels.userAction[value]);
          }
        );
      } catch (error) {
        Log.error(
          `Error connecting Signal, no live updates of GPU modes!`,
          error
        );
      }
    }

    // TODO: the following must to be moved out of here (way to much code in this module!)
    connectPowerSignal() {
      try {
        this._proxy.connectSignal(
          'NotifyGfxStatus',
          // @ts-ignore
          (proxy: any = null, name: string, value: object) => {
            if (value[0] !== this._powerState) this.updatePanelPower(value[0]);
          }
        );
      } catch (error) {
        Log.error(
          `Error connecting Signal, no live updates of GPU modes!`,
          error
        );
      }
    }

    getSupported(): boolean {
      try {
        let supported = this._proxy.SupportedSync();
        for (const [_key, _value] of Object.entries(supported)) {
          if (typeof _value == 'object') {
            for (const [_keyInner, _valueInner] of Object.entries(_value)) {
              this._supported[parseInt(_keyInner)] = parseInt(_valueInner);
            }
          }
        }

        return true;
      } catch (e) {
        Log.error('Graphics Mode DBus: get current mode failed!', e);
      }

      return false;
    }

    getVendor(): string {
      if (this.connected) {
        try {
          this._vendor = this._proxy.VendorSync();
          return this._vendor;
        } catch (e) {
          Log.error('Graphics Mode DBus: get current vendor failed!', e);
        }
      }
      return '';
    }

    getVersion(): string[] {
      if (this.connected) {
        try {
          const version = this._proxy.VersionSync();
          this._version = version.toString().split('.');
          return this._version;
        } catch (e) {
          Log.error('Graphics Mode DBus: get current version failed!', e);
        }
      }

      return ['0', '0', '0'];
    }

    getGfxMode(): number {
      if (this.connected) {
        try {
          this._lastState = parseInt(this._proxy.ModeSync());
          return this._lastState;
        } catch (e) {
          Log.error('Graphics Mode DBus: get current mode failed!', e);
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
          Log.error('Graphics Mode DBus switching failed!', e);
          sgfxctlExtension.notify(
            sgfxctlExtension.title,
            e.toString(),
            'gif/fire.gif'
          );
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
          Log.error('Graphics Mode DBus getting power mode failed!', e);
        }
      }

      this._powerState = 3;
      return false;
    }

    updatePanelPower(gpuPowerLocal: number = this._powerState) {
      if (gpuPowerLocal !== this._powerState) {
        this._powerState = gpuPowerLocal;

        // if integrated and active show notification
        if (gpuPowerLocal == 0 && this._lastState == 1) {
          // let's check the mode
          try {
            let mode = parseInt(this._proxy.ModeSync());
            if (Labels.gfxLabels[mode] == 'integrated')
              sgfxctlExtension.notify(
                sgfxctlExtension.title,
                `Your dedicated GPU turned on while you are on the integrated mode. This should not happen. It could be that another application rescanned your PCI bus. Rebooting is advised.`,
                'gif/fire.gif',
                'reboot'
              );
            else if (this._lastState !== mode) this._lastState = mode;
          } catch (e) {
            Log.error('Graphics Mode DBus getting mode failed!', e);
          }
        }

        this._updateMenu = true;
        this._sync();
      }
    }

    stop() {
      this.connected = false;
      this._proxy = null;
    }
  }
);
