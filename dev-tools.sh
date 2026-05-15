#!/bin/bash

EXTENSION_ID="habit-streak-tracker@talhasiddique7"
EXTENSION_PATH="$HOME/.local/share/gnome-shell/extensions/$EXTENSION_ID"
SCHEMA_SOURCE="$(dirname "$0")/schemas"
SCHEMA_DEST="$EXTENSION_PATH/schemas"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

compile_schemas() {
    echo -e "${YELLOW}Compiling schemas...${NC}"
    if [ ! -d "$SCHEMA_SOURCE" ]; then
        echo -e "${RED}Error: Schema source directory not found at $SCHEMA_SOURCE${NC}"
        return 1
    fi
    
    cd "$SCHEMA_SOURCE"
    if glib-compile-schemas .; then
        echo -e "${GREEN}Schemas compiled successfully${NC}"
        
        # Copy to extension directory if it exists
        if [ -d "$SCHEMA_DEST" ]; then
            cp gschemas.compiled "$SCHEMA_DEST/"
            echo -e "${GREEN}Compiled schema copied to extension directory${NC}"
        fi
        return 0
    else
        echo -e "${RED}Failed to compile schemas${NC}"
        return 1
    fi
}

disable_extension() {
    echo -e "${YELLOW}Disabling extension...${NC}"
    gnome-extensions disable "$EXTENSION_ID" 2>/dev/null
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}Extension disabled${NC}"
        return 0
    else
        echo -e "${RED}Failed to disable extension (may not be installed)${NC}"
        return 1
    fi
}

enable_extension() {
    echo -e "${YELLOW}Enabling extension...${NC}"
    gnome-extensions enable "$EXTENSION_ID" 2>/dev/null
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}Extension enabled${NC}"
        return 0
    else
        echo -e "${RED}Failed to enable extension (may not be installed)${NC}"
        return 1
    fi
}

restart_extension() {
    echo -e "${YELLOW}Restarting extension...${NC}"
    disable_extension
    compile_schemas
    enable_extension
}

show_status() {
    echo -e "${YELLOW}Extension status:${NC}"
    gnome-extensions show "$EXTENSION_ID" 2>/dev/null || echo -e "${RED}Extension not found${NC}"
}

show_help() {
    cat << EOF
Usage: $0 [COMMAND]

Commands:
    compile     Compile GSettings schemas
    disable     Disable the extension
    enable      Enable the extension
    restart     Disable, compile, and enable the extension
    status      Show extension status
    help        Show this help message

Examples:
    $0 compile
    $0 restart
    $0 disable
    $0 enable
EOF
}

# Main script
case "${1:-help}" in
    compile)
        compile_schemas
        ;;
    disable)
        disable_extension
        ;;
    enable)
        enable_extension
        ;;
    restart)
        restart_extension
        ;;
    status)
        show_status
        ;;
    help)
        show_help
        ;;
    *)
        echo -e "${RED}Unknown command: $1${NC}"
        show_help
        exit 1
        ;;
esac
