#!/usr/bin/env bash

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

EXTENSION_ID="$(sed -n 's/^[[:space:]]*"uuid":[[:space:]]*"\(.*\)",/\1/p' metadata.json | head -n1)"
if [[ -z "$EXTENSION_ID" ]]; then
    echo "Error: failed to read uuid from metadata.json"
    exit 1
fi

EXTENSION_PATH="$HOME/.local/share/gnome-shell/extensions/$EXTENSION_ID"
ZIP_FILE="$SCRIPT_DIR/$EXTENSION_ID.shell-extension.zip"

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

log_info() { echo -e "${YELLOW}$*${NC}"; }
log_ok() { echo -e "${GREEN}$*${NC}"; }
log_err() { echo -e "${RED}$*${NC}" >&2; }

require_cmd() {
    command -v "$1" >/dev/null 2>&1 || {
        log_err "Missing command: $1"
        exit 1
    }
}

compile_schemas() {
    require_cmd glib-compile-schemas
    if [[ ! -d "$SCRIPT_DIR/schemas" ]]; then
        log_err "schemas/ directory not found"
        exit 1
    fi
    log_info "Compiling schemas..."
    glib-compile-schemas "$SCRIPT_DIR/schemas"
    log_ok "Schemas compiled"
}

package_extension() {
    require_cmd zip
    compile_schemas
    log_info "Creating package: $ZIP_FILE"
    rm -f "$ZIP_FILE"
    (
        cd "$SCRIPT_DIR"
        zip -r "$ZIP_FILE" \
            metadata.json \
            extension.js \
            prefs.js \
            stylesheet.css \
            lib \
            schemas \
            icons \
            >/dev/null
    )
    log_ok "Package created: $ZIP_FILE"
}

install_extension() {
    require_cmd rsync
    compile_schemas
    log_info "Installing to: $EXTENSION_PATH"
    mkdir -p "$EXTENSION_PATH"

    rsync -a --delete \
        "$SCRIPT_DIR/metadata.json" \
        "$SCRIPT_DIR/extension.js" \
        "$SCRIPT_DIR/prefs.js" \
        "$SCRIPT_DIR/stylesheet.css" \
        "$SCRIPT_DIR/lib" \
        "$SCRIPT_DIR/schemas" \
        "$SCRIPT_DIR/icons" \
        "$EXTENSION_PATH/"

    log_ok "Installed extension files"
}

disable_extension() {
    require_cmd gnome-extensions
    log_info "Disabling extension..."
    if gnome-extensions disable "$EXTENSION_ID" >/dev/null 2>&1; then
        log_ok "Disabled"
    else
        log_info "Extension already disabled or not yet enabled"
    fi
}

enable_extension() {
    require_cmd gnome-extensions
    log_info "Enabling extension..."
    gnome-extensions enable "$EXTENSION_ID"
    log_ok "Enabled"
}

reload_extension() {
    disable_extension
    enable_extension
}

show_status() {
    require_cmd gnome-extensions
    log_info "Extension status:"
    gnome-extensions show "$EXTENSION_ID" || log_err "Extension not found"
}

deploy() {
    package_extension
    install_extension
    reload_extension
    show_status
    log_ok "Deploy complete"
}

show_help() {
    cat <<EOF
Usage: $0 [COMMAND]

Commands:
  compile   Compile GSettings schemas
  package   Compile and create .zip package
  install   Compile and install files to ~/.local/share/gnome-shell/extensions
  disable   Disable extension
  enable    Enable extension
  reload    Disable and enable extension
  deploy    Compile, package, install, reload, show status
  status    Show extension status
  help      Show this help

Examples:
  $0 package
  $0 deploy
EOF
}

case "${1:-deploy}" in
    compile) compile_schemas ;;
    package) package_extension ;;
    install) install_extension ;;
    disable) disable_extension ;;
    enable) enable_extension ;;
    reload) reload_extension ;;
    deploy) deploy ;;
    status) show_status ;;
    help) show_help ;;
    *)
        log_err "Unknown command: $1"
        show_help
        exit 1
        ;;
esac
