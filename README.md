# Decky File Manager

Decky File Manager is a file manager designed specifically for SteamOS and devices using systems based on it, providing file management directly inside Steam Gaming Mode.
The plugin is designed around a console-like experience, allowing users to browse, organize and manage their files using a game controller without needing to leave Steam or switch to Desktop Mode.

### File Management
<img width="960" height="540" alt="image" src="https://github.com/user-attachments/assets/50468f88-c707-47ac-a2e6-d70086b6c3c8" />

* Browse files and folders
* Navigate through the filesystem
* Copy files and folders
* Move files and folders
* Rename files and folders
* Delete files and folders
* Create new folders
* View file and folder properties
* Select files and folders
* File and folder context menus

### Storage
* Browse available storage devices
* Switch between different drives and storage locations
* Access internal and external storage
* Manage files across different storage devices

### Dual Panel
<img width="960" height="540" alt="image" src="https://github.com/user-attachments/assets/38bbb003-d358-44e7-8336-7e8db3e72133" />
<img width="960" height="540" alt="image" src="https://github.com/user-attachments/assets/397acbea-ee0d-49ee-aef8-3aa2932fa60a" />

The file manager provides a dual-panel interface for working with two locations at the same time.
This makes common tasks such as copying and moving files between folders or storage devices easier and faster.

### Background Operations
<img width="960" height="540" alt="image" src="https://github.com/user-attachments/assets/0a441c3d-e1f7-42ff-9526-15978e319ce3" />

File operations can run in the background, allowing the file manager to remain usable while longer operations are in progress.
Operations can be monitored through their progress information without blocking the rest of the interface.

### Text Editor
<img width="960" height="540" alt="image" src="https://github.com/user-attachments/assets/976b8413-e239-492e-80c9-f68abe0d4e5e" />

A built-in text editor allows text files to be opened and edited directly from the file manager.
This makes it possible to make quick changes to configuration files and other text-based files without leaving Steam Gaming Mode.

### Interface

The interface follows a SteamOS-inspired design focused on simplicity and usability.
It provides:

* Controller-friendly navigation
* Structured menus
* File and folder panels
* Storage navigation
* Context menus
* Improved focus management
* Layout optimized for Gaming Mode

### Pin to Steam Menu

The plugin settings include an optional **Pin to Steam Menu** toggle.
When it is enabled, a **File Manager** entry is added to Steam's main left-side menu so the existing full-screen file manager can be opened without going through the Decky Quick Access Menu first.
The preference is stored with the plugin settings and is restored after Steam or Decky restarts.
Disabling the toggle, reloading the plugin, or unloading it removes the menu entry.

Decky Loader does not provide an official API for Steam's main menu.
This feature uses the same React-tree injection pattern already used by other Decky plugins, anchored on Steam's `MainNavMenuContainer`.
Steam client updates can change that private structure.
If injection is unavailable, the entry is skipped and File Manager remains available from the plugin panel.
The plugin does not modify Steam's installed files, JavaScript bundles, or launch flags.

## Controls

| Button | Keyboard | Action |
|---|---|---|
| **X** | **Enter** | Open folder |
| **O** | **Esc** | Go up one directory (hold to exit the plugin) |
| **△** | **F4** | Options menu |
| **D-pad** | **Arrow keys** | Navigate, and move between panels |

## Languages

Decky File Manager currently supports:

* Portuguese (Brazil)
* English
* Spanish
* French
* German
* Chinese

## Installation

Decky File Manager can be installed through Decky Loader.
For manual installation and development, you need to download the actual release and install by decky loader as zip.
<img width="960" height="540" alt="image" src="https://github.com/user-attachments/assets/b2d5e1e3-93bd-4e33-a81a-4fbdd047f876" />

## Development

```bash
pnpm install        # or: npm install --legacy-peer-deps
pnpm run typecheck  # tsc --noEmit
pnpm run build      # rollup -c
pnpm run package    # builds Decky-File-Manager.zip
```

## Contributing
* Bug reports, suggestions and contributions are welcome.
* Some of these functions were initially implemented by [danielcamilo1](https://github.com/danielcamilo1/Decky-File-Manager).

If you encounter a problem or have an idea for improving Decky File Manager, please open an issue or submit a pull request.

## License

See the `LICENSE` file for license information.
