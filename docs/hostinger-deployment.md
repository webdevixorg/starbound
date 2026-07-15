# Hostinger Deployment

This repository uses a direct SSH deploy script for Hostinger VPS deployments.

## Script

- File: [deploy.ps1](../deploy.ps1)
- Run it from the project root on Windows PowerShell with SSH access to your Hostinger server.

## Git Bash Run Command

```bash
bash deploy.sh
```

Before running it, create `config/hostinger.env` with your Hostinger values.

## Windows Run Command

```powershell
$env:HOSTINGER_HOST = 'your-server-ip-or-hostname'
$env:HOSTINGER_USER = 'your-ssh-user'
$env:HOSTINGER_APP_PATH = '/var/www/starbound'
$env:HOSTINGER_PORT = '22'
.\deploy.ps1
```

Or run [deploy.cmd](../deploy.cmd) from PowerShell if you want a one-line launcher.

## Configuration

Set these environment variables in your shell or `config/hostinger.env`. `HOSTINGER_PORT` defaults to `22`.

- `HOSTINGER_HOST`: Hostinger VPS hostname or IP
- `HOSTINGER_PORT`: SSH port, usually `22`
- `HOSTINGER_USER`: SSH username for your Hostinger account. Do not use `root` unless Hostinger explicitly enabled it.
- `HOSTINGER_APP_PATH`: absolute path on the server, for example `/var/www/starbound`
- `HOSTINGER_SSH_KEY`: optional path to the private key that Hostinger has authorized. The Git Bash default on this machine is `/c/Users/infow/.ssh/id_ed25519`.

## Server prerequisites

- SSH access enabled in Hostinger
- Python 3 available on the server for the Django backend
- Node.js 18+ available on the server for the Next.js frontend
- PostgreSQL or MySQL configured for the backend, depending on your environment

## Notes

- The script syncs the repo to Hostinger and runs the remote setup steps over SSH.
- If you are using Hostinger shared hosting instead of a VPS, this script will need a different deployment model.
- If you see `Permission denied (publickey)`, confirm the public key is added in Hostinger and point `HOSTINGER_SSH_KEY` at the matching private key.