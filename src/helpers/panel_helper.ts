declare const imports: any;
// @ts-ignore: Me must be declared (even if unused) to allow external imports
// const Me = imports.misc.extensionUtils.getCurrentExtension();

/*
const Util = imports.misc.util;
const { main: Main, messageTray: MessageTray } = imports.ui;
*/

// @ts-ignore
import * as Util from 'resource:///org/gnome/shell/misc/util.js';
// @ts-ignore
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
// @ts-ignore
import * as MessageTray from 'resource:///org/gnome/shell/ui/messageTray.js';

import * as Resources from './resource_helpers';

export class PanelHelper {
  /**
   * shows a notification
   * @param {string} details notification message
   * @param {string} icon icon (as string)
   * @param {string} action should be empty by default
   * @param {number} urgency the urgency-level of the notification
   */
  public static notify(
    details: string,
    icon: string,
    action: string = '',
    urgency: number = 2
  ): void {
    const params = { gicon: Resources.Icon.getByName(icon) };
    const source = new MessageTray.Source(
      'Super Graphics Control',
      icon,
      params
    );
    const notification = new MessageTray.Notification(
      source,
      'Super Graphics Control',
      details,
      params
    );

    Main.messageTray.add(source);
    notification.setTransient(true);

    switch (action) {
      case 'logout':
        notification.setUrgency(3);
        notification.addAction('Log Out Now!', () => {
          Util.spawnCommandLine('gnome-session-quit');
        });
        break;
      case 'reboot':
        notification.setUrgency(3);
        notification.addAction('Reboot Now!', () => {
          Util.spawnCommandLine('shutdown -ar now');
        });
        break;
      default:
        notification.setUrgency(urgency);
    }

    source.showNotification(notification);
  }
}
