<div align="center">
  <img src="https://i.ibb.co/L5S2tH7/logo.png" alt="StackPort Logo" width="100"/>
  <h1>StackPort</h1>
  <p>A modern, lightweight, and extensible SSH Client and SFTP Browser built with Electron and Vue 3.</p>
</div>

---

## ✨ Features

- 🖥️ **Integrated Terminal:** Full-featured xterm.js terminal with local shell and remote SSH support.
- 📁 **SFTP File Browser:** Visually navigate remote servers, upload/download files, and manage directories.
- ✏️ **Remote File Editor:** Edit files directly on your remote server in an elegant code editor with syntax highlighting (Prism.js).
- 🔐 **Secure Credential Vault:** Safely store connection details (passwords and private keys) encrypted via AES-GCM, protected by a Master Password.
- 🎨 **Beautiful Theming:** Impeccable Light and Dark Modes, complete with a suite of dynamic terminal color presets (Dracula, Nord, Tokyo Night, etc.).
- 🚀 **Performant & Lightweight:** Built using the snappy Vite + Vue 3 ecosystem.

## 📸 Screenshots

*(TBD - Add a screenshot of the main terminal interface and the credential vault here)*

## 🛠️ Technology Stack

- **Framework**: [Electron](https://www.electronjs.org/)
- **Frontend**: [Vue 3](https://vuejs.org/) (Composition API) + [Vite](https://vitejs.dev/)
- **Styling**: [Tailwind CSS v4](https://tailwindcss.com/)
- **Terminal**: [Xterm.js](https://xtermjs.org/)
- **SSH/SFTP Backend**: [ssh2](https://github.com/mscdex/ssh2)
- **Local Storage**: `electron-store` with native crypto encryption.

## 📦 Getting Started

### Prerequisites

Ensure you have [Node.js](https://nodejs.org/) (v20+ recommended) and `npm` installed on your machine.

### Installation

1. Clone the repository:
```bash
git clone https://github.com/yourusername/stackport.git
cd stackport
```

2. Install dependencies:
```bash
npm install
```

### Development

To start the Vite Hot-Reloading development server alongside Electron:

```bash
npm run dev
```

### Building for Production

To package the application for your local OS:

```bash
# First, run the build step to compile the React/Vue code and the Preload scripts
npm run build
```
*(You will need `electron-builder` or Electron Forge configured to bundle this into an `.exe` or `.dmg` for distribution).*

## 🔒 Security Note

StackPort contains a **Credential Vault** that asks you to set a Master Password. Your connection hosts, usernames, passwords, and SSH keys are encrypted (AES-GCM) locally on your disk. There is no cloud telemetry—your data stays entirely on your machine.

---

<div align="center">
  <small>Built with ❤️</small>
</div>
