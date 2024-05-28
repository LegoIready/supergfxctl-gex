declare const imports: any;

// @ts-ignore
import * as Util from 'resource:///org/gnome/shell/misc/util.js';
// @ts-ignore
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
// @ts-ignore
import * as MessageTray from 'resource:///org/gnome/shell/ui/messageTray.js';

import * as Resources from './resource_helpers';
import { ActionType } from '../types/action_type';
import { UrgencyLevel } from '../types/urgency_level';

export class PanelHelper {
  /**
   * shows a notification
   * @param {string} details notification message
   * @param {string} iconName icon-name (as string)
   * @param {ActionType} action should be empty by default
   * @param {UrgencyLevel} urgency the urgency-level of the notification
   */
  public static notify(
    details: string,
    iconName: string,
    action: ActionType = ActionType.None,
    urgency: UrgencyLevel = UrgencyLevel.Normal
  ): void {
    const icon = Resources.Icon.getByName(iconName);
    const source = new MessageTray.Source({
      title: 'SuperGFX',
      icon: icon,
      iconName: iconName,
      policy: new MessageTray.NotificationGenericPolicy(), // default (desktop-)policy
    });
    const notification = new MessageTray.Notification({
      source: source,
      title: 'Graphics',
      body: details,
      gicon: icon,
      iconName: iconName,
      isTransient: true,
    });

    Main.messageTray.add(source);

    switch (action) {
      case ActionType.Logout:
        notification.urgency = UrgencyLevel.Critical;
        notification.addAction('Log Out Now!', () => {
          Util.spawnCommandLine('gnome-session-quit');
        });
        break;
      case ActionType.Reboot:
        notification.urgency = UrgencyLevel.Critical;
        notification.addAction('Reboot Now!', () => {
          Util.spawnCommandLine('shutdown -ar now');
        });
        break;
      default:
        notification.urgency = urgency;
    }

    source.addNotification(notification);
  }
}
