# SSSBTPairing

Pair an official DualShock 3 with a PSP Go without a PlayStation 3.

Author: [Sergio SSantiago](https://github.com/SergioSSantiago)

Live page: [https://sssbtpairing.vercel.app](https://sssbtpairing.vercel.app)

The page is in English, Spanish, and the four official languages of Switzerland: German, French, Italian, and Romansh.

## Why the PSP scan never lists the controller

A DualShock 3 with blinking lights is paging a console address stored inside the pad. It does not answer a Bluetooth inquiry, so **Manage Bluetooth Devices → Register New Device** can list neighbouring devices and still never list the controller.

A PlayStation 3 finishes the link by writing two addresses over USB:

1. The PSP Go's Bluetooth address goes into the controller.
2. The controller's Bluetooth address goes into the PSP Go, while the console is on **Register a PS3 System Controller**.

SSSBTPairing does those two writes in Chrome or Edge. When the PSP accepts the controller it leaves USB mode. The browser often reports that the write failed. That message means the console dropped the cable session. Unplug both cables and press **PS**.

The Wi-Fi address shown in the PSP's System Information screen is not the Bluetooth address. The page reads the Bluetooth address from the console on the registration screen.

## What you need

- A PSP Go.
- An official DualShock 3. Over USB its name is `PLAYSTATION(R)3 Controller`.
- A computer with Chrome or Edge.
- A USB cable for the controller and a USB cable for the PSP Go.

## Pair

1. On the PSP Go open **Settings → Bluetooth Device Settings**. Turn Bluetooth on.
2. Open **Manage Bluetooth Devices → Register a PS3 System Controller** and confirm.
3. Connect the USB cable when the console asks for it. On that screen the PSP is no longer a disk. If the computer still mounts a disk named PSP, the browser cannot open it: return to the registration screen and connect the cable there.
4. Open [the pairing page](https://sssbtpairing.vercel.app) and connect the DualShock 3. Choose `PLAYSTATION(R)3 Controller`.
5. Connect the PSP. Choose the Sony device with no product name (`054C:03B4`), not the controller.
6. Press **Pair**. The page writes the PSP address into the controller, then writes the controller address into the PSP.
7. Unplug both cables and press **PS**. The lights stop blinking and the controller works.

## If it does not connect

- Leave the registration screen up until Pair has finished.
- In the device list, the controller has a name and the PSP does not.
- Pair again from the registration screen. The controller keeps the last address written into it.
- Controllers that are not an official DualShock 3 are not supported. They do not answer the same USB reports.
- **Reconnecting after pairing:** You only need this page once. To reconnect later, turn Bluetooth on and press **PS**. An official DualShock 3 is supported natively by the PSP Go and does not need any Bluetooth controller plugin. If a third-party Bluetooth controller plugin (such as PSPGoBT) is enabled, it can interfere with reconnecting and leave the PSP showing the controller as connected while the LEDs keep blinking. Disable the plugin, fully power off the PSP Go, turn it back on, and press **PS**.

## What the page sends

Both devices speak Sony feature report `0xF5` on the registration screen.

- Feature `0xF2`, starting at byte 4, is that device's own Bluetooth address in display order (`00:24:33:…` on a PSP Go).
- The page sends feature `0xF5` as `01` plus the six address bytes. The controller stores that as `01 00` plus the address.
- The PSP's `0xF5` report is empty until a controller is stored. After the write the console disconnects from USB. Chrome reports `Failed to write the feature report.` The controller is paired.

The log stays in the browser. **Send log** uploads it, including the two addresses, only when you press the button.

The page shows three public numbers: visits, completed pairings, and pairings someone confirmed with **It worked**. To report a problem, use [GitHub issues](https://github.com/SergioSSantiago/SSSBTPairing/issues/new?template=problem.yml). Leave Bluetooth addresses out of the report.

## License

[MIT](LICENSE). Copyright 2026 Sergio SSantiago.
